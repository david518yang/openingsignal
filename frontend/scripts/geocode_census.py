#!/usr/bin/env python3
"""
Geocode restaurants missing lat/lon using US Census Geocoder API
Free, no API key needed
"""
import requests
import time
import json
from urllib.parse import quote

SUPABASE_URL = "https://ophczyptgannnsfpiylm.supabase.co"
SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9waGN6eXB0Z2Fubm5zZnBpeWxtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODg0OTA5OCwiZXhwIjoyMDc0NDI1MDk4fQ.CNelC8lhsbb0YoRZGY6l7kaSIp8wMYcFRfKn6KGoMEU"

HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json"
}

# California bounding box
CA_BOUNDS = {
    "min_lat": 32.534156,
    "max_lat": 42.009518,
    "min_lng": -124.409591,
    "max_lng": -114.131211
}

def is_in_california(lat, lng):
    return (CA_BOUNDS["min_lat"] <= lat <= CA_BOUNDS["max_lat"] and
            CA_BOUNDS["min_lng"] <= lng <= CA_BOUNDS["max_lng"])

def fetch_missing_coords():
    """Fetch all restaurants missing coordinates"""
    all_missing = []
    page = 0
    page_size = 1000
    
    while True:
        url = f"{SUPABASE_URL}/rest/v1/restaurants"
        params = {
            "select": "id,restaurant_name,address,city,state,zip_code,latitude,longitude",
            "or": "(latitude.is.null,longitude.is.null)",
            "limit": page_size,
            "offset": page * page_size
        }
        
        resp = requests.get(url, headers=HEADERS, params=params)
        resp.raise_for_status()
        data = resp.json()
        
        if not data:
            break
            
        all_missing.extend(data)
        page += 1
        
        if len(data) < page_size:
            break
    
    return all_missing

def geocode_census(street, city, state, zip_code):
    """Geocode using US Census API"""
    address = f"{street}, {city}, {state} {zip_code}".strip()
    if not address or address == ", ,  ":
        return None
    
    url = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress"
    params = {
        "address": address,
        "benchmark": "Public_AR_Current",
        "format": "json"
    }
    
    try:
        resp = requests.get(url, params=params, timeout=30)
        resp.raise_for_status()
        data = resp.json()
        
        matches = data.get("result", {}).get("addressMatches", [])
        if not matches:
            return None
        
        match = matches[0]
        coords = match.get("coordinates", {})
        
        return {
            "lat": coords.get("y"),
            "lng": coords.get("x"),
            "matched_address": match.get("matchedAddress")
        }
    except Exception as e:
        print(f"  Geocoding error: {e}")
        return None

def validate_result(result, original_zip):
    """Validate geocoding result is reasonable"""
    if not result:
        return {"valid": False, "issues": ["No result"], "confidence": 0}
    
    lat = result["lat"]
    lng = result["lng"]
    issues = []
    confidence = 100
    
    # Must be in California
    if not is_in_california(lat, lng):
        issues.append(f"Outside California ({lat:.4f}, {lng:.4f})")
        confidence = 0
    
    # Check for ocean (too far west)
    if lng < -124.5:
        issues.append(f"In Pacific Ocean (lng: {lng:.4f})")
        confidence = 0
    
    # Check for round numbers (suspicious)
    if lat == round(lat) and lng == round(lng):
        issues.append(f"Suspicious round coordinates ({lat}, {lng})")
        confidence = 0
    
    # Check matched address contains CA
    matched = result.get("matched_address", "")
    if matched and "CA" not in matched.upper():
        issues.append(f"Matched address not in CA: {matched}")
        confidence = 0
    
    return {
        "valid": len(issues) == 0,
        "issues": issues,
        "confidence": confidence,
        "lat": lat,
        "lng": lng,
        "matched_address": matched
    }

def update_restaurant(restaurant_id, lat, lng):
    """Update restaurant with coordinates"""
    url = f"{SUPABASE_URL}/rest/v1/restaurants"
    params = {"id": f"eq.{restaurant_id}"}
    data = {"latitude": lat, "longitude": lng}
    
    resp = requests.patch(url, headers=HEADERS, params=params, json=data)
    return resp.status_code == 204

def main():
    print("=== Geocoding Restaurants with US Census API ===\n")
    
    # Fetch missing
    print("Fetching restaurants missing coordinates...")
    missing = fetch_missing_coords()
    print(f"Found {len(missing)} restaurants missing coordinates\n")
    
    if not missing:
        print("No restaurants need geocoding!")
        return
    
    # Process
    validated = []
    failed = []
    suspicious = []
    
    print("Geocoding addresses (~1 req/sec)...")
    print("This will take approximately {} minutes\n".format(len(missing) // 60))
    
    start_time = time.time()
    
    for i, restaurant in enumerate(missing, 1):
        name = restaurant.get("restaurant_name", "Unknown")
        street = restaurant.get("address") or ""
        city = restaurant.get("city") or ""
        state = restaurant.get("state") or "CA"
        zip_code = restaurant.get("zip_code") or ""
        
        # Progress every 50
        if i % 50 == 0 or i == len(missing):
            elapsed = time.time() - start_time
            rate = i / elapsed if elapsed > 0 else 1
            remaining = len(missing) - i
            eta_min = remaining / rate / 60 if rate > 0 else 0
            pct = (i / len(missing)) * 100
            print(f"  Progress: {i}/{len(missing)} ({pct:.1f}%) | Valid: {len(validated)} | Failed: {len(failed)} | ETA: {eta_min:.0f}min")
        
        # Geocode
        result = geocode_census(street, city, state, zip_code)
        validation = validate_result(result, zip_code)
        
        if not result:
            failed.append({
                "restaurant": restaurant,
                "reason": "No geocoding result"
            })
        elif not validation["valid"]:
            suspicious.append({
                "restaurant": restaurant,
                "validation": validation,
                "reason": "; ".join(validation["issues"])
            })
        else:
            validated.append({
                "id": restaurant["id"],
                "name": name,
                "lat": validation["lat"],
                "lng": validation["lng"],
                "matched_address": validation["matched_address"]
            })
        
        # Rate limit
        time.sleep(1)
    
    # Summary
    print("\n=== Results Summary ===")
    print(f"✅ Valid results: {len(validated)}")
    print(f"⚠️  Suspicious (failed validation): {len(suspicious)}")
    print(f"❌ Failed (no result): {len(failed)}")
    
    # Show suspicious
    if suspicious:
        print("\n=== Suspicious Results (NOT updated) ===")
        for s in suspicious[:10]:
            r = s["restaurant"]
            v = s["validation"]
            print(f"\n  {r.get('restaurant_name')}")
            print(f"    Address: {r.get('address')}, {r.get('city')}, {r.get('state')} {r.get('zip_code')}")
            print(f"    Issues: {s['reason']}")
            if v.get('lat') and v.get('lng'):
                print(f"    Coords: ({v['lat']:.4f}, {v['lng']:.4f})")
        if len(suspicious) > 10:
            print(f"\n  ... and {len(suspicious) - 10} more")
    
    # Show failed samples
    if failed:
        print("\n=== Sample Failed (no match) ===")
        for f in failed[:5]:
            r = f["restaurant"]
            print(f"\n  {r.get('restaurant_name')}")
            print(f"    {r.get('address')}, {r.get('city')}, {r.get('state')} {r.get('zip_code')}")
        if len(failed) > 5:
            print(f"\n  ... and {len(failed) - 5} more")
    
    # Update database
    if validated:
        print(f"\n=== Updating {len(validated)} restaurants in Supabase ===")
        updated = 0
        errors = 0
        
        for i, item in enumerate(validated, 1):
            if update_restaurant(item["id"], item["lat"], item["lng"]):
                updated += 1
            else:
                errors += 1
            
            if i % 100 == 0:
                print(f"  Updated {i}/{len(validated)}...")
        
        print(f"\n✅ Successfully updated: {updated}")
        if errors:
            print(f"❌ Errors: {errors}")
    
    # Final summary
    elapsed = (time.time() - start_time) / 60
    print("\n=== Final Summary ===")
    print(f"Total processed: {len(missing)}")
    print(f"Updated in DB: {len(validated)}")
    print(f"Skipped (suspicious): {len(suspicious)}")
    print(f"Skipped (no match): {len(failed)}")
    print(f"Time elapsed: {elapsed:.1f} minutes")

if __name__ == "__main__":
    main()
