import asyncio
import os

from apify_client import ApifyClientAsync
from dotenv import load_dotenv
from rapidfuzz import process, fuzz


def _status_from_apify(item):
    if item.get("permanentlyClosed") is True:
        return "CLOSED_PERMANENTLY"
    if item.get("temporarilyClosed") is True:
        return "CLOSED_TEMPORARILY"
    return "OPERATIONAL"


def _place_url_from_apify(item):
    # Prefer a canonical place link if we can build it; otherwise fall back to Apify's search URL.
    cid = item.get("cid")
    if cid:
        # Canonical place URL by cid (widely used in the wild)
        return f"https://maps.google.com/?cid={cid}"
    pid = item.get("placeId")
    if pid:
        return f"https://www.google.com/maps/search/?api=1&query_place_id={pid}"
    return item.get("url")  # search URL


def normalize_from_apify(item, takeover_candidate=None):
    return {
        "business_status": _status_from_apify(item),
        "google_place_url": _place_url_from_apify(item),
        "website": item.get("website"),
        "takeover_candidate": takeover_candidate,
    }


async def search_place(session, restaurant_name: str, address: str):
    """
    Searches for a place on Google Maps using Apify.
    """
    load_dotenv()
    apify_token = os.environ.get("APIFY_TOKEN")
    if not apify_token:
        raise ValueError("APIFY_TOKEN environment variable not set.")

    apify_client = ApifyClientAsync(apify_token)

    actor_client = apify_client.actor("compass~crawler-google-places")

    search_query = f"{restaurant_name} {address}"
    run_input = {
        "searchStringsArray": [search_query],
        "maxCrawledPlaces": 5,
    }

    call_result = await actor_client.call(run_input=run_input)

    if not call_result or not call_result.get("defaultDatasetId"):
        print("Actor run failed or did not produce a dataset.")
        return None

    dataset_client = apify_client.dataset(call_result["defaultDatasetId"])
    list_items_result = await dataset_client.list_items()

    if list_items_result.items:
        items = list_items_result.items
        print(f"DEBUG: Received {len(items)} items from Apify: {[item.get('title') for item in items]}")

        best_match_item = None
        
        # Strategy 1: Find the best match for the target restaurant
        search_name_lower = restaurant_name.lower()
        
        # First, try for a direct match
        direct_match_index = -1
        for i, item in enumerate(items):
            title = item.get("title")
            if title and search_name_lower in title.lower():
                print(f"DEBUG: Found direct match: '{title}'")
                best_match_item = item
                direct_match_index = i
                break
        
        # If no direct match, fall back to fuzzy matching
        if not best_match_item:
            print("DEBUG: No direct match found, falling back to fuzzy matching.")
            choices = [item.get("title", "") for item in items if item]
            best_match = process.extractOne(restaurant_name, choices, score_cutoff=75)
            if best_match:
                print(f"DEBUG: Best fuzzy match: {best_match}")
                best_match_item = items[best_match[2]]
                direct_match_index = best_match[2]

        # If we have a match, remove it from the list to analyze the rest
        if best_match_item:
            items.pop(direct_match_index)
        else:
            print("DEBUG: No suitable match found after direct and fuzzy search.")
            return None

        # Strategy 2: Check remaining items for a takeover signal
        takeover_candidate = None
        for other_item in items:
            if _status_from_apify(other_item) == "CLOSED_PERMANENTLY":
                other_title = other_item.get("title", "")
                # Check if the name is dissimilar to avoid flagging the same restaurant
                similarity = fuzz.ratio(search_name_lower, other_title.lower())
                if similarity < 50:  # Low similarity threshold
                    print(f"DEBUG: Found takeover candidate: '{other_title}' (Similarity: {similarity})")
                    takeover_candidate = {
                        "name": other_title,
                        "status": "CLOSED_PERMANENTLY"
                    }
                    break  # Found one, no need to check further
        
        return normalize_from_apify(best_match_item, takeover_candidate)

    return None


if __name__ == "__main__":

    async def main():
        # Example usage:
        # Make sure to set the APIFY_TOKEN in your .env file or environment
        # restaurant_name = "The French Laundry"
        # address = "6640 Washington St, Yountville, CA 94599"
        restaurant_name = "Super Peach"
        address = "10250 Santa Monica Blvd"
        result = await search_place(None, restaurant_name, address)
        print(result)

    asyncio.run(main())
