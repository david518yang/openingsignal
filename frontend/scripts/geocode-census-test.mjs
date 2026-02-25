import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const CA_BOUNDS = {
  minLat: 32.534156,
  maxLat: 42.009518,
  minLng: -124.409591,
  maxLng: -114.131211,
};

function isInCalifornia(lat, lng) {
  return lat >= CA_BOUNDS.minLat && lat <= CA_BOUNDS.maxLat &&
         lng >= CA_BOUNDS.minLng && lng <= CA_BOUNDS.maxLng;
}

async function geocodeCensus(address) {
  const url = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(address)}&benchmark=Public_AR_Current&format=json`;

  const response = await fetch(url);
  const data = await response.json();
  const match = data.result?.addressMatches?.[0];

  if (!match) return null;

  return {
    lat: match.coordinates.y,
    lng: match.coordinates.x,
    matchedAddress: match.matchedAddress,
  };
}

async function main() {
  console.log("=== Census Geocoder Test (5 addresses) ===\n");

  const { data: restaurants } = await supabase
    .from("restaurants")
    .select("id, restaurant_name, address, city, state, zip_code")
    .is("latitude", null)
    .limit(5);

  for (const r of restaurants) {
    const address = `${r.address}, ${r.city}, ${r.state || "CA"} ${r.zip_code}`;
    console.log(`📍 ${r.restaurant_name}`);
    console.log(`   Input: ${address}`);

    const result = await geocodeCensus(address);

    if (result) {
      const inCA = isInCalifornia(result.lat, result.lng);
      console.log(`   Matched: ${result.matchedAddress}`);
      console.log(`   Coords: (${result.lat.toFixed(6)}, ${result.lng.toFixed(6)})`);
      console.log(`   In CA: ${inCA ? "✅ Yes" : "❌ No"}`);
    } else {
      console.log(`   ❌ No match found`);
    }
    console.log("");

    await new Promise(r => setTimeout(r, 1000)); // Rate limit
  }
}

main().catch(console.error);
