import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

// Load env vars
dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const geocodioKey = process.env.GEOCODIO_API_KEY;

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

async function geocodeBatch(addresses) {
  const url = `https://api.geocod.io/v1.9/geocode?api_key=${geocodioKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(addresses),
  });
  if (!response.ok) {
    throw new Error(`Geocodio error: ${response.status}`);
  }
  return response.json();
}

async function main() {
  console.log("=== Test Run: 5 Addresses ===\n");

  // Get 5 restaurants missing coords
  const { data: restaurants } = await supabase
    .from("restaurants")
    .select("id, restaurant_name, address, city, state, zip_code")
    .is("latitude", null)
    .limit(5);

  console.log(`Testing with ${restaurants.length} restaurants:\n`);

  const addresses = restaurants.map((r) =>
    [r.address, r.city, r.state || "CA", r.zip_code].filter(Boolean).join(", ")
  );

  addresses.forEach((a, i) => console.log(`${i + 1}. ${a}`));
  console.log("\nGeocoding...\n");

  const results = await geocodeBatch(addresses);

  for (const [address, data] of Object.entries(results.results)) {
    const result = data.response?.results?.[0];
    const restaurant = restaurants.find(
      (r) => [r.address, r.city, r.state || "CA", r.zip_code].filter(Boolean).join(", ") === address
    );

    console.log(`📍 ${restaurant?.restaurant_name || "Unknown"}`);
    console.log(`   Input: ${address}`);

    if (result) {
      const { lat, lng } = result.location;
      const inCA = isInCalifornia(lat, lng);
      const state = result.address_components?.state;

      console.log(`   Matched: ${result.formatted_address}`);
      console.log(`   Coords: (${lat}, ${lng})`);
      console.log(`   Accuracy: ${result.accuracy} (${result.accuracy_type})`);
      console.log(`   State: ${state}`);
      console.log(`   In CA bounds: ${inCA ? "✅ Yes" : "❌ No"}`);
      console.log(`   Validation: ${inCA && state === "CA" && result.accuracy >= 0.8 ? "✅ PASS" : "⚠️ REVIEW"}`);
    } else {
      console.log(`   ❌ No result`);
    }
    console.log("");
  }
}

main().catch(console.error);
