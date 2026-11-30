import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

// Load env vars
dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// California bounding box
const CA_BOUNDS = {
  minLat: 32.534156,
  maxLat: 42.009518,
  minLng: -124.409591,
  maxLng: -114.131211,
};

// LA County bounding box (more restrictive)
const LA_COUNTY_BOUNDS = {
  minLat: 33.7037,  // South (San Pedro area)
  maxLat: 34.8233,  // North (Lancaster area)
  minLng: -118.9448, // West (Malibu area)
  maxLng: -117.6462, // East (Pomona area)
};

// Expanded SoCal bounds for addresses that might be slightly outside LA County
const SOCAL_BOUNDS = {
  minLat: 32.5,   // South (includes San Diego border)
  maxLat: 35.8,   // North (includes Bakersfield)
  minLng: -121.0, // West (coast with buffer)
  maxLng: -114.5, // East (includes desert)
};

function isInCalifornia(lat, lng) {
  return (
    lat >= CA_BOUNDS.minLat &&
    lat <= CA_BOUNDS.maxLat &&
    lng >= CA_BOUNDS.minLng &&
    lng <= CA_BOUNDS.maxLng
  );
}

function isInLACounty(lat, lng) {
  return (
    lat >= LA_COUNTY_BOUNDS.minLat &&
    lat <= LA_COUNTY_BOUNDS.maxLat &&
    lng >= LA_COUNTY_BOUNDS.minLng &&
    lng <= LA_COUNTY_BOUNDS.maxLng
  );
}

function isInSoCal(lat, lng) {
  return (
    lat >= SOCAL_BOUNDS.minLat &&
    lat <= SOCAL_BOUNDS.maxLat &&
    lng >= SOCAL_BOUNDS.minLng &&
    lng <= SOCAL_BOUNDS.maxLng
  );
}

function isValidCAZip(zip) {
  if (!zip) return true;
  const zipNum = parseInt(zip.toString().substring(0, 5));

  return zipNum >= 90000 && zipNum <= 96199;
}

// LA County ZIP code prefixes (90xxx, 91xxx, some 93xxx)
function isLACountyZip(zip) {
  if (!zip) return false;
  const zipNum = parseInt(zip.toString().substring(0, 5));

  // LA County ZIPs: 90001-90899, 91001-91899, 93510-93599
  return (zipNum >= 90001 && zipNum <= 90899) ||
         (zipNum >= 91001 && zipNum <= 91899) ||
         (zipNum >= 93510 && zipNum <= 93599);
}

// US Census Geocoder - completely free, no API key needed
async function geocodeCensus(street, city, state, zip) {
  const benchmark = "Public_AR_Current";
  const vintage = "Current_Current";

  // Format address for Census API
  const address = encodeURIComponent(`${street}, ${city}, ${state} ${zip}`);

  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${address}&benchmark=${benchmark}&format=json`;

  try {
    const response = await fetch(url, { timeout: 30000 });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const match = data.result?.addressMatches?.[0];

    if (!match) {
      return null;
    }

    return {
      lat: match.coordinates.y,
      lng: match.coordinates.x,
      matchedAddress: match.matchedAddress,
      tigerLineId: match.tigerLine?.tigerLineId,
      side: match.tigerLine?.side,
    };
  } catch (error) {
    return null;
  }
}

function validateResult(result, originalZip) {
  if (!result) {
    return { valid: false, issues: ["No result"], confidence: 0 };
  }

  const issues = [];
  const warnings = [];
  const { lat, lng, matchedAddress } = result;
  let confidence = 100;

  // 1. Must be in California
  if (!isInCalifornia(lat, lng)) {
    issues.push(`Outside California (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    confidence = 0;
  }

  // 2. Check if in LA County (expected for most addresses)
  const inLACounty = isInLACounty(lat, lng);
  const inSoCal = isInSoCal(lat, lng);
  const hasLACountyZip = isLACountyZip(originalZip);

  if (hasLACountyZip && !inLACounty) {
    if (inSoCal) {
      // Slightly outside LA County but in SoCal - warning but allow
      warnings.push(`ZIP ${originalZip} is LA County but coords slightly outside bounds`);
      confidence -= 10;
    } else {
      // Way outside LA County - reject
      issues.push(`LA County ZIP ${originalZip} geocoded outside SoCal`);
      confidence = 0;
    }
  }

  // 3. Check for ocean (longitude too far west for the latitude)
  // Pacific coast is roughly at -118.5 to -124 depending on latitude
  if (lng < -124.5) {
    issues.push(`In Pacific Ocean (lng: ${lng.toFixed(4)})`);
    confidence = 0;
  }

  // 4. Sanity check - coords should not be exactly round numbers (often indicates bad geocode)
  if (lat === Math.round(lat) && lng === Math.round(lng)) {
    issues.push(`Suspicious round coordinates (${lat}, ${lng})`);
    confidence = 0;
  }

  // 5. Check matched address similarity (basic check)
  if (matchedAddress && !matchedAddress.toUpperCase().includes("CA")) {
    issues.push(`Matched address not in CA: ${matchedAddress}`);
    confidence = 0;
  }

  return {
    valid: issues.length === 0,
    issues,
    warnings,
    confidence,
    lat,
    lng,
    matchedAddress,
    inLACounty,
  };
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log("\n=== Geocoding with US Census Geocoder (FREE) ===\n");

  // Fetch restaurants missing coordinates
  console.log("Fetching restaurants missing coordinates...");

  let allMissing = [];
  let page = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from("restaurants")
      .select("id, restaurant_name, address, city, state, zip_code, latitude, longitude")
      .or("latitude.is.null,longitude.is.null")
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      console.error("Error fetching restaurants:", error);

      return;
    }

    if (!data || data.length === 0) break;
    allMissing = allMissing.concat(data);
    page++;

    if (data.length < pageSize) break;
  }

  console.log(`Found ${allMissing.length} restaurants missing coordinates\n`);

  if (allMissing.length === 0) {
    console.log("No restaurants need geocoding!");

    return;
  }

  // Process one at a time (Census API is free but needs rate limiting)
  const validated = [];
  const failed = [];
  const suspicious = [];

  console.log("Geocoding addresses (this will take a while)...");
  console.log("Census API is free but rate-limited to ~1 req/sec\n");

  const startTime = Date.now();
  let processed = 0;

  for (const restaurant of allMissing) {
    processed++;
    const street = restaurant.address || "";
    const city = restaurant.city || "";
    const state = restaurant.state || "CA";
    const zip = restaurant.zip_code || "";

    // Progress update every 50 addresses
    if (processed % 50 === 0 || processed === allMissing.length) {
      const elapsed = (Date.now() - startTime) / 1000;
      const rate = processed / elapsed;
      const remaining = allMissing.length - processed;
      const eta = remaining / rate;

      console.log(
        `  Progress: ${processed}/${allMissing.length} ` +
        `(${((processed / allMissing.length) * 100).toFixed(1)}%) ` +
        `| Valid: ${validated.length} | Failed: ${failed.length} ` +
        `| ETA: ${Math.ceil(eta / 60)} min`
      );
    }

    const result = await geocodeCensus(street, city, state, zip);
    const validation = validateResult(result, zip);

    if (!result) {
      failed.push({
        restaurant,
        address: `${street}, ${city}, ${state} ${zip}`,
        reason: "No geocoding result",
      });
    } else if (!validation.valid) {
      suspicious.push({
        restaurant,
        address: `${street}, ${city}, ${state} ${zip}`,
        validation,
        reason: validation.issues.join("; "),
      });
    } else {
      validated.push({
        id: restaurant.id,
        latitude: validation.lat,
        longitude: validation.lng,
        restaurant_name: restaurant.restaurant_name,
        matchedAddress: validation.matchedAddress,
        inLACounty: validation.inLACounty,
        confidence: validation.confidence,
        warnings: validation.warnings,
      });
    }

    // Rate limit: 1 request per second
    await sleep(1000);
  }

  console.log("\n=== Results Summary ===\n");
  console.log(`✅ Valid results: ${validated.length}`);
  console.log(`⚠️  Suspicious (failed validation): ${suspicious.length}`);
  console.log(`❌ Failed (no result): ${failed.length}`);

  // LA County breakdown
  const inLACount = validated.filter((v) => v.inLACounty).length;
  const outsideLACount = validated.length - inLACount;
  console.log(`\n📍 Location breakdown:`);
  console.log(`   In LA County: ${inLACount}`);
  console.log(`   Outside LA County (but valid CA): ${outsideLACount}`);

  // Show addresses with warnings
  const withWarnings = validated.filter((v) => v.warnings && v.warnings.length > 0);

  if (withWarnings.length > 0) {
    console.log(`\n⚠️  Addresses with warnings: ${withWarnings.length}`);
    withWarnings.slice(0, 5).forEach((w, i) => {
      console.log(`   ${i + 1}. ${w.restaurant_name}: ${w.warnings.join(", ")}`);
    });
  }

  console.log("");

  // Show suspicious results
  if (suspicious.length > 0) {
    console.log("=== Suspicious Results (rejected) ===\n");
    suspicious.slice(0, 10).forEach((s, i) => {
      console.log(`${i + 1}. ${s.restaurant.restaurant_name}`);
      console.log(`   Address: ${s.address}`);
      console.log(`   Issues: ${s.reason}`);

      if (s.validation.lat && s.validation.lng) {
        console.log(`   Coords: (${s.validation.lat.toFixed(4)}, ${s.validation.lng.toFixed(4)})`);
      }

      console.log("");
    });

    if (suspicious.length > 10) {
      console.log(`   ... and ${suspicious.length - 10} more\n`);
    }
  }

  // Show some failures
  if (failed.length > 0) {
    console.log("=== Sample Failed Addresses (no match) ===\n");
    failed.slice(0, 5).forEach((f, i) => {
      console.log(`${i + 1}. ${f.restaurant.restaurant_name}`);
      console.log(`   ${f.address}`);
      console.log("");
    });

    if (failed.length > 5) {
      console.log(`   ... and ${failed.length - 5} more\n`);
    }
  }

  // Update Supabase
  if (validated.length > 0) {
    console.log(`\nUpdating ${validated.length} restaurants in Supabase...`);

    let updated = 0;
    let errors = 0;

    for (let i = 0; i < validated.length; i += 100) {
      const batch = validated.slice(i, i + 100);

      for (const item of batch) {
        const { error } = await supabase
          .from("restaurants")
          .update({
            latitude: item.latitude,
            longitude: item.longitude,
          })
          .eq("id", item.id);

        if (error) {
          errors++;
        } else {
          updated++;
        }
      }

      console.log(`  Updated ${Math.min(i + 100, validated.length)}/${validated.length}...`);
    }

    console.log(`\n✅ Successfully updated: ${updated}`);

    if (errors > 0) {
      console.log(`❌ Errors: ${errors}`);
    }
  }

  // Final summary
  const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
  console.log("\n=== Final Summary ===\n");
  console.log(`Total processed: ${allMissing.length}`);
  console.log(`Updated in DB: ${validated.length}`);
  console.log(`Skipped (suspicious): ${suspicious.length}`);
  console.log(`Skipped (no match): ${failed.length}`);
  console.log(`Time elapsed: ${elapsed} minutes`);
}

main().catch(console.error);
