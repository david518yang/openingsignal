-- Backfill migration: flatten people/sos_organizers/authorized_employees JSONB
-- from the old enrichment shape (pdl_phones, pdl_emails, pdl_enrichment, etc.)
-- to the new flat shape (phone, email, confidence, sources, retrieved_at, etc.)
--
-- Safe to re-run: only touches rows where at least one person has pdl_lookup_at.

DO $$
DECLARE
  r RECORD;
  col TEXT;
  arr JSONB;
  new_arr JSONB;
  person JSONB;
  best_phone TEXT;
  best_email TEXT;
  best_phone_type TEXT;
  best_carrier TEXT;
  best_carrier_type TEXT;
  best_confidence NUMERIC;
  sources_arr JSONB;
  retrieved TEXT;
  scored JSONB;
  phone_entry JSONB;
  i INT;
  changed BOOLEAN;
BEGIN
  FOR r IN
    SELECT id, people, sos_organizers, authorized_employees
    FROM restaurants
    WHERE (
      people::text LIKE '%pdl_lookup_at%'
      OR sos_organizers::text LIKE '%pdl_lookup_at%'
      OR authorized_employees::text LIKE '%pdl_lookup_at%'
    )
  LOOP
    changed := FALSE;

    FOREACH col IN ARRAY ARRAY['people', 'sos_organizers', 'authorized_employees']
    LOOP
      CASE col
        WHEN 'people' THEN arr := r.people;
        WHEN 'sos_organizers' THEN arr := r.sos_organizers;
        WHEN 'authorized_employees' THEN arr := r.authorized_employees;
      END CASE;

      IF arr IS NULL OR jsonb_typeof(arr) != 'array' THEN
        CONTINUE;
      END IF;

      new_arr := '[]'::jsonb;

      FOR i IN 0 .. jsonb_array_length(arr) - 1
      LOOP
        person := arr -> i;

        -- Skip if already migrated (has retrieved_at but no pdl_lookup_at)
        IF person ? 'retrieved_at' AND NOT (person ? 'pdl_lookup_at') THEN
          new_arr := new_arr || jsonb_build_array(person);
          CONTINUE;
        END IF;

        -- Skip un-enriched people (no pdl_lookup_at)
        IF NOT (person ? 'pdl_lookup_at') THEN
          new_arr := new_arr || jsonb_build_array(person);
          CONTINUE;
        END IF;

        -- Extract best phone: contact_info.phone -> phone_number -> scored_phones[0].number -> pdl_phones[0].number
        best_phone := NULL;
        best_phone_type := NULL;
        best_carrier := NULL;
        best_carrier_type := NULL;

        -- Try scored_phones first (already ranked)
        scored := person -> 'scored_phones';
        IF scored IS NOT NULL AND jsonb_typeof(scored) = 'array' AND jsonb_array_length(scored) > 0 THEN
          best_phone := scored -> 0 ->> 'number';
          best_phone_type := scored -> 0 ->> 'type';
        END IF;

        -- Fallback: contact_info.phone
        IF best_phone IS NULL OR best_phone = '' THEN
          best_phone := person -> 'contact_info' ->> 'phone';
        END IF;

        -- Fallback: phone_number
        IF best_phone IS NULL OR best_phone = '' THEN
          best_phone := person ->> 'phone_number';
        END IF;

        -- Fallback: pdl_phones[0].number
        IF best_phone IS NULL OR best_phone = '' THEN
          IF person -> 'pdl_phones' IS NOT NULL AND jsonb_typeof(person -> 'pdl_phones') = 'array' AND jsonb_array_length(person -> 'pdl_phones') > 0 THEN
            best_phone := person -> 'pdl_phones' -> 0 ->> 'number';
          END IF;
        END IF;

        -- Extract carrier info from pdl_phones or searchbug_phones matching best_phone
        IF best_phone IS NOT NULL AND best_phone != '' THEN
          -- Check pdl_phones for carrier info
          IF person -> 'pdl_phones' IS NOT NULL AND jsonb_typeof(person -> 'pdl_phones') = 'array' THEN
            FOR phone_entry IN SELECT value FROM jsonb_array_elements(person -> 'pdl_phones')
            LOOP
              IF phone_entry ->> 'number' = best_phone THEN
                IF best_carrier IS NULL THEN best_carrier := phone_entry ->> 'carrier'; END IF;
                IF best_carrier_type IS NULL THEN best_carrier_type := phone_entry ->> 'carrier_type'; END IF;
                IF best_phone_type IS NULL OR best_phone_type = '' OR best_phone_type = 'unknown' THEN
                  best_phone_type := phone_entry ->> 'type';
                END IF;
                EXIT;
              END IF;
            END LOOP;
          END IF;
          -- Check searchbug_phones for carrier info
          IF person -> 'searchbug_phones' IS NOT NULL AND jsonb_typeof(person -> 'searchbug_phones') = 'array' THEN
            FOR phone_entry IN SELECT value FROM jsonb_array_elements(person -> 'searchbug_phones')
            LOOP
              IF phone_entry ->> 'number' = best_phone THEN
                IF best_carrier IS NULL THEN best_carrier := phone_entry ->> 'carrier'; END IF;
                IF best_carrier_type IS NULL THEN best_carrier_type := phone_entry ->> 'carrier_type'; END IF;
                IF best_phone_type IS NULL OR best_phone_type = '' OR best_phone_type = 'unknown' THEN
                  best_phone_type := phone_entry ->> 'type';
                END IF;
                EXIT;
              END IF;
            END LOOP;
          END IF;
        END IF;

        -- Extract best email: contact_info.email -> pdl_emails[0] -> searchbug_emails[0]
        best_email := NULL;
        best_email := person -> 'contact_info' ->> 'email';
        IF best_email IS NULL OR best_email = '' THEN
          IF person -> 'pdl_emails' IS NOT NULL AND jsonb_typeof(person -> 'pdl_emails') = 'array' AND jsonb_array_length(person -> 'pdl_emails') > 0 THEN
            best_email := person -> 'pdl_emails' ->> 0;
          END IF;
        END IF;
        IF best_email IS NULL OR best_email = '' THEN
          IF person -> 'searchbug_emails' IS NOT NULL AND jsonb_typeof(person -> 'searchbug_emails') = 'array' AND jsonb_array_length(person -> 'searchbug_emails') > 0 THEN
            best_email := person -> 'searchbug_emails' ->> 0;
          END IF;
        END IF;

        -- Extract confidence: scored_phones[0].confidence -> pdl_enrichment.confidence
        best_confidence := NULL;
        IF scored IS NOT NULL AND jsonb_typeof(scored) = 'array' AND jsonb_array_length(scored) > 0 THEN
          best_confidence := (scored -> 0 ->> 'confidence')::numeric;
        END IF;
        IF best_confidence IS NULL AND person -> 'pdl_enrichment' IS NOT NULL THEN
          best_confidence := (person -> 'pdl_enrichment' ->> 'confidence')::numeric;
        END IF;

        -- Extract sources from contact_enrichment_sources[].provider
        sources_arr := '[]'::jsonb;
        IF person -> 'contact_enrichment_sources' IS NOT NULL AND jsonb_typeof(person -> 'contact_enrichment_sources') = 'array' THEN
          SELECT jsonb_agg(DISTINCT value ->> 'provider')
          INTO sources_arr
          FROM jsonb_array_elements(person -> 'contact_enrichment_sources');
          IF sources_arr IS NULL THEN sources_arr := '[]'::jsonb; END IF;
        END IF;

        -- Rename pdl_lookup_at -> retrieved_at
        retrieved := person ->> 'pdl_lookup_at';

        -- Build new person object
        person := jsonb_build_object(
          'name', person -> 'name',
          'roles', person -> 'roles',
          'role', person -> 'role',
          'address', person -> 'address',
          'phone', COALESCE(NULLIF(best_phone, ''), NULL),
          'email', COALESCE(NULLIF(best_email, ''), NULL),
          'phone_type', COALESCE(NULLIF(best_phone_type, ''), NULL),
          'carrier', COALESCE(NULLIF(best_carrier, ''), NULL),
          'carrier_type', COALESCE(NULLIF(best_carrier_type, ''), NULL),
          'sources', sources_arr,
          'confidence', COALESCE(best_confidence, 0),
          'retrieved_at', retrieved
        );

        -- Remove null keys for cleanliness
        person := person - '{}'::text[];

        new_arr := new_arr || jsonb_build_array(person);
        changed := TRUE;
      END LOOP;

      -- Update only if something changed
      IF changed THEN
        CASE col
          WHEN 'people' THEN
            UPDATE restaurants SET people = new_arr WHERE id = r.id;
          WHEN 'sos_organizers' THEN
            UPDATE restaurants SET sos_organizers = new_arr WHERE id = r.id;
          WHEN 'authorized_employees' THEN
            UPDATE restaurants SET authorized_employees = new_arr WHERE id = r.id;
        END CASE;
      END IF;

    END LOOP;
  END LOOP;
END $$;
