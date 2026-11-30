import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

// Load env vars
dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;
const geocodioKey = process.env.GEOCODIO_API_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials");
  process.exit(1);
}

if (!geocodioKey) {
  console.error("Missing GEOCODIO_API_KEY");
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

function isInCalifornia(lat, lng) {
  return (
    lat >= CA_BOUNDS.minLat &&
    lat <= CA_BOUNDS.maxLat &&
    lng >= CA_BOUNDS.minLng &&
    lng <= CA_BOUNDS.maxLng
  );
}

function isValidCAZip(zip) {
  if (!zip) return true; // Don't fail if no zip returned
  const zipNum = parseInt(zip.toString().substring(0, 5));

  return zipNum >= 90000 && zipNum <= 96199;
}

function validateResult(result, originalAddress) {
  const issues = [];

  if (!result || !result.location) {
    return { valid: false, issues: ["No location returned"] };
  }

  const { lat, lng } = result.location;
  const state = result.address_components?.state;
  const zip = result.address_components?.zip;
  const accuracy = result.accuracy;
  const accuracyType = result.accuracy_type;

  // 1. Bounding box check
  if (!isInCalifornia(lat, lng)) {
    issues.push(`Outside CA bounds (${lat}, ${lng})`);
  }

  // 2. State check
  if (state && state.toUpperCase() !== "CA") {
    issues.push(`Wrong state: ${state}`);
  }

  // 3. ZIP check
  if (!isValidCAZip(zip)) {
    issues.push(`Invalid CA ZIP: ${zip}`);
  }

  // 4. Accuracy check (0-1 scale, we want >= 0.8)
  if (accuracy < 0.8) {
    issues.push(`Low accuracy: ${accuracy}`);
  }

  // 5. Accuracy type check
  const goodTypes = ["rooftop", "point", "range_interpolation", "nearest_rooftop_match"];

  if (accuracyType && !goodTypes.includes(accuracyType)) {
    issues.push(`Low precision type: ${accuracyType}`);
  }

  return {
    valid: issues.length === 0,
    issues,
    lat,
    lng,
    accuracy,
    accuracyType,
    matchedAddress: result.formatted_address,
  };
}

async function geocodeAddress(address) {
  const url = `https://api.geocod.io/v1.9/geocode?q=${encodeURIComponent(address)}&api_key=${geocodioKey}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Geocodio API error: ${response.status}`);
  }

  const data = await response.json();

  return data.results?.[0] || null;
}

async function geocodeBatch(addresses) {
  // Geocodio batch endpoint - up to 10,000 addresses
  const url = `https://api.geocod.io/v1.9/geocode?api_key=${geocodioKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(addresses),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Geocodio batch API error: ${response.status} - ${error}`);
  }

  return response.json();
}

async function main() {
  console.log("\n=== Geocoding Missing Coordinates ===\n");

  // 1. Fetch restaurants missing coordinates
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

  // Check daily limit
  if (allMissing.length > 2500) {
    console.log(`Warning: ${allMissing.length} addresses exceeds daily free limit of 2500`);
    console.log("Processing first 2500 only. Run again tomorrow for the rest.\n");
    allMissing = allMissing.slice(0, 2500);
  }

  // 2. Prepare addresses for geocoding
  const addressMap = new Map();
  const addressList = [];

  for (const restaurant of allMissing) {
    const fullAddress = [
      restaurant.address,
      restaurant.city,
      restaurant.state || "CA",
      restaurant.zip_code,
    ]
      .filter(Boolean)
      .join(", ");

    addressMap.set(fullAddress, restaurant);
    addressList.push(fullAddress);
  }

  console.log(`Geocoding ${addressList.length} addresses via Geocodio...`);
  console.log("Processing in batches of 100 with rate limiting...\n");

  // 3. Process in smaller batches (100 at a time)
  const BATCH_SIZE = 100;
  const allBatchResults = [];

  for (let i = 0; i < addressList.length; i += BATCH_SIZE) {
    const batch = addressList.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(addressList.length / BATCH_SIZE);

    process.stdout.write(`  Batch ${batchNum}/${totalBatches} (${batch.length} addresses)...`);

    try {
      const batchResults = await geocodeBatch(batch);
      allBatchResults.push(...batchResults.results);
      console.log(" ✓");
    } catch (error) {
      console.log(` ✗ Error: ${error.message}`);
      // Continue with next batch
    }

    // Rate limit: wait 1 second between batches
    if (i + BATCH_SIZE < addressList.length) {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  console.log(`\nProcessed ${allBatchResults.length} addresses\n`);

  // Create a mock batchResults object for compatibility
  const batchResults = { results: allBatchResults };

  // 4. Process and validate results
  const validated = [];
  const failed = [];
  const suspicious = [];

  // Batch results is an array with { query, response } objects
  for (const item of batchResults.results) {
    const address = item.query;
    const restaurant = addressMap.get(address);

    if (!restaurant) {
      console.log(`Warning: No restaurant found for address: ${address}`);
      continue;
    }

    const topResult = item.response?.results?.[0];
    const validation = validateResult(topResult, address);

    if (!topResult) {
      failed.push({
        restaurant,
        address,
        reason: "No geocoding result",
      });
    } else if (!validation.valid) {
      suspicious.push({
        restaurant,
        address,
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
        accuracy: validation.accuracy,
        accuracyType: validation.accuracyType,
      });
    }
  }

  console.log("=== Results Summary ===\n");
  console.log(`✅ Valid results: ${validated.length}`);
  console.log(`⚠️  Suspicious (failed validation): ${suspicious.length}`);
  console.log(`❌ Failed (no result): ${failed.length}`);
  console.log("");

  // 5. Show suspicious results
  if (suspicious.length > 0) {
    console.log("=== Suspicious Results (not updated) ===\n");
    suspicious.slice(0, 10).forEach((s, i) => {
      console.log(`${i + 1}. ${s.restaurant.restaurant_name}`);
      console.log(`   Address: ${s.address}`);
      console.log(`   Issues: ${s.reason}`);

      if (s.validation.lat && s.validation.lng) {
        console.log(`   Coords: (${s.validation.lat}, ${s.validation.lng})`);
      }

      console.log("");
    });

    if (suspicious.length > 10) {
      console.log(`   ... and ${suspicious.length - 10} more\n`);
    }
  }

  // 6. Show failed results
  if (failed.length > 0) {
    console.log("=== Failed Results (no geocoding match) ===\n");
    failed.slice(0, 10).forEach((f, i) => {
      console.log(`${i + 1}. ${f.restaurant.restaurant_name}`);
      console.log(`   Address: ${f.address}`);
      console.log("");
    });

    if (failed.length > 10) {
      console.log(`   ... and ${failed.length - 10} more\n`);
    }
  }

  // 7. Update Supabase with validated results
  if (validated.length > 0) {
    console.log(`\nUpdating ${validated.length} restaurants in Supabase...`);

    let updated = 0;
    let errors = 0;

    // Update in batches of 100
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
          console.error(`Error updating ${item.id}:`, error.message);
          errors++;
        } else {
          updated++;
        }
      }

      // Progress update
      console.log(`  Updated ${Math.min(i + 100, validated.length)}/${validated.length}...`);
    }

    console.log(`\n✅ Successfully updated: ${updated}`);

    if (errors > 0) {
      console.log(`❌ Errors: ${errors}`);
    }
  }

  // 8. Final summary
  console.log("\n=== Final Summary ===\n");
  console.log(`Total processed: ${allMissing.length}`);
  console.log(`Updated in DB: ${validated.length}`);
  console.log(`Skipped (suspicious): ${suspicious.length}`);
  console.log(`Skipped (no match): ${failed.length}`);

  const remaining = allMissing.length - validated.length;

  if (remaining > 0) {
    console.log(`\n${remaining} restaurants still need coordinates (manual review recommended)`);
  }
}

main().catch(console.error);
