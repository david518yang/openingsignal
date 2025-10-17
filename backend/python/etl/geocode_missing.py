"""
Geocode missing coordinates using Nominatim (OpenStreetMap).

Usage (examples):
  python -m etl.geocode_missing --limit 100 --sleep-seconds 1.2 --country US
  NOMINATIM_EMAIL=you@example.com python -m etl.geocode_missing --dry-run

Environment required:
  - SUPABASE_URL
  - SUPABASE_KEY (service role recommended for updates)
Optional:
  - NOMINATIM_EMAIL (used in User-Agent and email param per usage policy)

Notes:
  - Respects Nominatim usage policy (1 req/sec). Tune with --sleep-seconds.
  - Uses structured query: street, city, postalcode, country.
"""

from __future__ import annotations

import os
import time
import argparse
import logging
from typing import Optional, Tuple, Dict, Any, List

import requests
from supabase import create_client, Client
from dotenv import load_dotenv, find_dotenv


logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

# Load environment variables from .env (search upward)
load_dotenv(find_dotenv(), override=False)


def get_supabase_client() -> Client:
    supabase_url = os.getenv('SUPABASE_URL')
    supabase_key = os.getenv('SUPABASE_KEY') or os.getenv('SUPABASE_ANON_KEY')
    if not supabase_url or not supabase_key:
        raise RuntimeError('Missing SUPABASE_URL or SUPABASE_KEY/SUPABASE_ANON_KEY environment variables')
    return create_client(supabase_url, supabase_key)


def build_user_agent() -> str:
    email = os.getenv('NOMINATIM_EMAIL', '').strip()
    base = 'restaurant-finder-geocoder/1.0'
    return f"{base} ({email})" if email else base


def _clean_street_address(street: str) -> str:
    """Remove unit/suite/apartment markers that confuse geocoders."""
    if not street:
        return street
    s = street.strip()
    # Normalize spaces
    while '  ' in s:
        s = s.replace('  ', ' ')
    # Remove common unit markers (case-insensitive)
    markers = [
        ' apt', ' apartment', ' unit', ' suite', ' ste', ' rm', ' room', ' fl', ' floor'
    ]
    s_lower = s.lower()
    cut_idx = len(s)
    for m in markers:
        idx = s_lower.find(m + ' ')
        if idx == -1:
            idx = s_lower.find(m + '#')
        if idx == -1 and m.strip() != '#':
            idx = s_lower.find(m + '#')
        if idx != -1:
            cut_idx = min(cut_idx, idx)
    # Also strip plain '#' unit markers
    hash_idx = s.find('#')
    if hash_idx != -1:
        cut_idx = min(cut_idx, hash_idx)
    s = s[:cut_idx].strip(' ,')
    return s


def _split_city_and_zip(city: Optional[str], zip_code: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    """If city field contains a ZIP at the end (e.g., 'LOS ANGELES 90034'), split it out."""
    c = (city or '').strip()
    z = (zip_code or '').strip()
    if c:
        parts = c.split()
        if parts and parts[-1].isdigit() and len(parts[-1]) in (5, 9) and not z:
            z = parts[-1]
            c = ' '.join(parts[:-1]).strip()
    return (c or None), (z or None)


def _free_form_geocode(q: str, timeout_seconds: int = 15) -> Optional[Tuple[float, float, Dict[str, Any]]]:
    params = {
        'format': 'jsonv2',
        'limit': 1,
        'addressdetails': 0,
        'q': q,
        'countrycodes': 'us'
    }
    email = os.getenv('NOMINATIM_EMAIL', '').strip()
    if email:
        params['email'] = email
    headers = {'User-Agent': build_user_agent()}
    try:
        resp = requests.get('https://nominatim.openstreetmap.org/search', params=params, headers=headers, timeout=timeout_seconds)
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, list) and len(data) > 0:
            top = data[0]
            lat_str = top.get('lat')
            lon_str = top.get('lon')
            if lat_str is None or lon_str is None:
                return None
            return float(lat_str), float(lon_str), top
        return None
    except Exception as exc:
        logger.warning(f"Nominatim free-form error for '{q}': {exc}")
        return None


def geocode_with_nominatim(
    street_address: str,
    city: Optional[str],
    postal_code: Optional[str],
    country: str = 'US',
    timeout_seconds: int = 15,
) -> Optional[Tuple[float, float, Dict[str, Any]]]:
    """
    Use Nominatim structured search to geocode an address.
    Returns (lat, lon, raw_json) or None if not found.
    """
    # Clean inputs
    cleaned_street = _clean_street_address(street_address or '')
    city, postal_code = _split_city_and_zip(city, postal_code)

    params = {
        'format': 'jsonv2',
        'limit': 1,
        'addressdetails': 0,
        'street': cleaned_street,
        'city': city or '',
        'postalcode': postal_code or '',
        'state': 'CA',
        'country': country or '',
        'countrycodes': 'us',
    }
    email = os.getenv('NOMINATIM_EMAIL', '').strip()
    if email:
        params['email'] = email

    headers = {
        'User-Agent': build_user_agent()
    }

    try:
        resp = requests.get('https://nominatim.openstreetmap.org/search', params=params, headers=headers, timeout=timeout_seconds)
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, list) and len(data) > 0:
            top = data[0]
            lat_str = top.get('lat')
            lon_str = top.get('lon')
            if lat_str is None or lon_str is None:
                return None
            try:
                lat = float(lat_str)
                lon = float(lon_str)
            except (TypeError, ValueError):
                return None
            return lat, lon, top
        # Fallback: free-form query
        free_q_parts = [cleaned_street]
        if city:
            free_q_parts.append(city)
        # Prefer state for disambiguation
        free_q_parts.append('CA')
        if postal_code:
            free_q_parts.append(postal_code)
        q = ', '.join([p for p in free_q_parts if p])
        return _free_form_geocode(q, timeout_seconds=timeout_seconds)
    except Exception as exc:
        logger.warning(f"Nominatim error for '{street_address}, {city} {postal_code}': {exc}")
        return None


def fetch_missing_coordinates(client: Client, limit: int) -> List[Dict[str, Any]]:
    """Fetch restaurants where latitude or longitude is NULL."""
    # Use OR filter for null checks
    # Select only needed columns
    query = client.table('restaurants') \
        .select('id, street_address, city, zip_code, latitude, longitude') \
        .or_('latitude.is.null,longitude.is.null') \
        .limit(limit)
    result = query.execute()
    return result.data or []


def update_coordinates(client: Client, restaurant_id: str, lat: float, lon: float) -> None:
    client.table('restaurants').update({'latitude': lat, 'longitude': lon}).eq('id', restaurant_id).execute()


def main():
    parser = argparse.ArgumentParser(description='Geocode missing coordinates with Nominatim.')
    parser.add_argument('--limit', type=int, default=200, help='Max number of rows to process')
    parser.add_argument('--sleep-seconds', type=float, default=1.1, help='Delay between requests to respect rate limits')
    parser.add_argument('--country', type=str, default='US', help='Country code/name for structured query')
    parser.add_argument('--dry-run', action='store_true', help='Do not write updates to DB')
    args = parser.parse_args()

    logger.info('Starting geocode_missing script')
    logger.info(f"Limit={args.limit}, sleep={args.sleep_seconds}s, country={args.country}, dry_run={args.dry_run}")

    client = get_supabase_client()
    rows = fetch_missing_coordinates(client, args.limit)
    if not rows:
        logger.info('No rows with missing coordinates found')
        return

    logger.info(f"Found {len(rows)} row(s) missing coordinates")
    processed = 0
    updated = 0
    skipped = 0

    for row in rows:
        processed += 1
        restaurant_id = row.get('id')
        street_address = row.get('street_address') or ''
        city = row.get('city') or ''
        zip_code = row.get('zip_code') or ''

        if not street_address:
            logger.info(f"[{processed}] Skipping id={restaurant_id}: no street_address")
            skipped += 1
            continue

        logger.info(f"[{processed}] Geocoding '{street_address}, {city} {zip_code}' (id={restaurant_id})")

        result = geocode_with_nominatim(street_address, city, zip_code, country=args.country)

        if result is None:
            logger.info(f"[{processed}] No match found")
            skipped += 1
        else:
            lat, lon, raw = result
            logger.info(f"[{processed}] → lat={lat:.6f}, lon={lon:.6f}")
            if not args.dry_run:
                try:
                    update_coordinates(client, restaurant_id, lat, lon)
                    updated += 1
                except Exception as exc:
                    logger.warning(f"[{processed}] Update failed for id={restaurant_id}: {exc}")
                    skipped += 1
            else:
                updated += 1  # Count as potential update

        # Respect rate limits
        time.sleep(max(0.0, args.sleep_seconds))

    logger.info(f"Done. processed={processed}, updated={updated}, skipped={skipped}")


if __name__ == '__main__':
    main()


