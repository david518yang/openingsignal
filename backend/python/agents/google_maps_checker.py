import requests
import os

# Never hardcode your API key directly in the code.
API_KEY = os.environ.get("GOOGLE_MAPS_API_KEY")

if not API_KEY:
    print("WARNING: GOOGLE_MAPS_API_KEY environment variable not set. Google Maps functionality will be disabled.")


def geocode_address(address: str):
    """Geocode an address using Google Geocoding API with Los Angeles bias."""
    if not API_KEY:
        return None

    try:
        # Ensure the address includes Los Angeles, CA to avoid ambiguity
        # Only add if it doesn't already contain "Los Angeles" or "LA"
        address_upper = address.upper()
        if "LOS ANGELES" not in address_upper and ", CA" not in address_upper:
            # If no city/state info, append Los Angeles, CA
            enhanced_address = f"{address}, Los Angeles, CA"
        else:
            enhanced_address = address
        
        url = "https://maps.googleapis.com/maps/api/geocode/json"
        params = {
            "address": enhanced_address,
            "key": API_KEY,
            # Bias results to Los Angeles area (Downtown LA coordinates)
            "bounds": "33.7,-118.7|34.3,-117.9",  # LA County bounding box
            "region": "us",  # Prefer US results
            "components": "country:US|administrative_area:CA"  # Restrict to California, US
        }
        response = requests.get(url, params=params)
        data = response.json()
        
        if data.get('status') == 'OK' and data.get('results'):
            # Get the first result
            result = data['results'][0]
            location = result['geometry']['location']
            
            # Validate that the result is actually in Los Angeles area
            lat, lng = location['lat'], location['lng']
            
            # LA County bounds: lat ~33.7 to 34.9, lon ~-119.0 to -117.6
            if 33.7 <= lat <= 34.9 and -119.0 <= lng <= -117.6:
                return lat, lng
            else:
                # Result is outside LA County - try again with more specific query
                print(f"Geocoding result outside LA County for '{address}': ({lat}, {lng})")
                
                # Try a second attempt with explicit "Los Angeles, CA" appended
                retry_address = f"{address}, Los Angeles, CA 90001"  # Add default LA zip
                params["address"] = retry_address
                response = requests.get(url, params=params)
                data = response.json()
                
                if data.get('status') == 'OK' and data.get('results'):
                    result = data['results'][0]
                    location = result['geometry']['location']
                    lat, lng = location['lat'], location['lng']
                    
                    if 33.7 <= lat <= 34.9 and -119.0 <= lng <= -117.6:
                        return lat, lng
                    else:
                        print(f"Retry also failed - still outside LA County: ({lat}, {lng})")
                        return None
                else:
                    print(f"Retry geocoding failed for '{retry_address}': {data.get('status')}")
                    return None
        else:
            print(f"Geocoding failed for '{enhanced_address}': {data.get('status')}")
            return None
    except Exception as e:
        print(f"An error occurred during geocoding: {e}")
        return None

def check_existing_place(lat: float, lng: float):
    """Check for existing places at a given lat/lng using new Google Places API (New)."""
    if not API_KEY:
        return {"status": "API_NOT_CONFIGURED", "places": []}

    try:
        # Use the new Places API (New) - searchNearby endpoint
        url = "https://places.googleapis.com/v1/places:searchNearby"
        headers = {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": API_KEY,
            "X-Goog-FieldMask": "places.displayName,places.types"
        }
        body = {
            "locationRestriction": {
                "circle": {
                    "center": {
                        "latitude": lat,
                        "longitude": lng
                    },
                    "radius": 50.0
                }
            }
        }
        
        response = requests.post(url, json=body, headers=headers)
        data = response.json()
        
        if response.status_code == 200 and data.get('places'):
            places = []
            for place in data['places']:
                places.append({
                    "name": place.get('displayName', {}).get('text', 'N/A'),
                    "types": place.get('types', [])
                })
            return {"status": "FOUND", "places": places}
        else:
            return {"status": "NOT_FOUND", "places": []}
    except Exception as e:
        print(f"An error occurred during place check: {e}")
        return {"status": "API_ERROR", "places": []}

def check_address_for_existing_place(address: str):
    """Geocode an address and then check for existing places."""
    if not API_KEY:
        return {"status": "API_NOT_CONFIGURED", "places": []}

    coords = geocode_address(address)
    if coords:
        lat, lng = coords
        return check_existing_place(lat, lng)
    else:
        return {"status": "GEOCODING_FAILED", "places": []}

if __name__ == '__main__':
    # The address you want to look up
    address = "450 Serra Mall, Stanford, CA 94305"

    try:
        # --- Step 1: Geocode the address to get latitude and longitude ---
        print(f"Geocoding address: {address}\n")
        geocode_result = geocode_address(address)

        if not geocode_result:
            print("No results found for that address.")
        else:
            lat, lng = geocode_result
            print(f"Coordinates found: Lat={lat}, Lng={lng}\n")

            # --- Step 2: Use the coordinates to find nearby places ---
            print("Finding nearby businesses at these coordinates...\n")
            # Use a small radius to search only at the exact location
            places_result = check_existing_place(lat, lng)

            # --- Step 3: Print the results ---
            if places_result.get('status') == 'FOUND':
                print("Businesses found:")
                for place in places_result['places']:
                    name = place.get('name', 'N/A')
                    # 'types' is a list, so we'll join it into a string
                    types = ", ".join(place.get('types', []))
                    print(f"- {name} (Types: {types})")
            else:
                print("No businesses found at this specific location.")

    except Exception as e:
        print(f"An error occurred: {e}")
