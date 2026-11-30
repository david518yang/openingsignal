import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const geocodioKey = process.env.GEOCODIO_API_KEY;

async function main() {
  const addresses = [
    "17515 COLIMA RD STE B, CITY OF INDUSTRY, CA, 91748",
    "7108 PASEO DEL RIO, BELL GARDENS, CA, 90201",
  ];

  const url = `https://api.geocod.io/v1.9/geocode?api_key=${geocodioKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(addresses),
  });

  const data = await response.json();
  console.log("Raw response structure:");
  console.log(JSON.stringify(data, null, 2));
}

main().catch(console.error);
