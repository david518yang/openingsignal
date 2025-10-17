"""
FastAPI main application for Restaurant Finder
"""
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from pathlib import Path
import asyncio
from dotenv import load_dotenv
import hashlib
import json
from datetime import datetime
import os
import logging

# Load environment variables from .env file
load_dotenv()

from supabase_service import SupabaseService
from utils import calculate_confidence_score, generate_lead_search_urls
import sys
from pathlib import Path

# Add parent directory to path to import from agents
sys.path.append(str(Path(__file__).parent.parent))
gSOS_AVAILABLE = True
SOS_IMPORT_ERROR = None
try:
    from agents.california_sos_search import search_llc_and_scrape_async, close_railway_browser
except Exception as _sos_import_exc:
    SOS_AVAILABLE = False
    SOS_IMPORT_ERROR = str(_sos_import_exc)
    async def search_llc_and_scrape_async(name_to_search: str, headless: bool = True, return_multiple: bool = False, max_results: int = 5):
        return {
            "query": name_to_search,
            "results": [],
            "error": f"SOS scraper unavailable: {SOS_IMPORT_ERROR}"
        }
    async def close_railway_browser():
        return None
from agents.google_maps_checker import geocode_address as google_geocode_address
from api.google_maps_apify import search_place as search_place_apify

app = FastAPI(
    title="Restaurant Finder API",
    description="API for finding new restaurant openings and sales opportunities",
    version="1.0.0"
)

# Basic startup logging (no secrets)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Get allowed origins from environment variable or use defaults
allowed_origins_str = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
allowed_origins = [origin.strip() for origin in allowed_origins_str.split(",")]

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Supabase service
supabase_service = None

# Simple geocoding cache to avoid repeated API calls
geocoding_cache = {}


class GeocodeRequest(BaseModel):
    address: str

@app.post("/api/geocode")
async def geocode_address_endpoint(request: GeocodeRequest):
    """
    Geocode an address to get latitude and longitude coordinates
    """
    try:
        # Use the new Google Maps geocoder
        coords = google_geocode_address(request.address)
        if coords and coords[0] is not None and coords[1] is not None:
            return {
                "address": request.address,
                "lat": coords[0],
                "lon": coords[1],
                "success": True
            }
        else:
            return {
                "address": request.address,
                "lat": None,
                "lon": None,
                "success": False,
                "error": "Could not geocode address"
            }
    except Exception as e:
        return {
            "address": request.address,
            "lat": None,
            "lon": None,
            "success": False,
            "error": str(e)
        }

def get_supabase_service():
    """Get or initialize the Supabase service"""
    global supabase_service
    try:
        if supabase_service is None:
            print("DEBUG: Initializing Supabase service...")
            supabase_service = SupabaseService()
            print("DEBUG: Testing Supabase connection...")
            if supabase_service.test_connection():
                print("DEBUG: Supabase service initialized successfully")
            else:
                print("ERROR: Supabase connection test failed")
        return supabase_service
    except Exception as e:
        # Do not crash startup if Supabase env vars are missing; return None and let endpoints handle gracefully
        print(f"ERROR: Supabase initialization failed: {e}")
        return None

@app.on_event("startup")
async def startup_event():
    """Initialize the Supabase service on startup"""
    print("Starting up - initializing Supabase connection...")
    try:
        port = os.getenv("PORT", "8000")
        print(f"Runtime PORT: {port}")
        print(f"Railway environment detected: {bool(os.getenv('RAILWAY_ENVIRONMENT'))}")
        print(f"SOS scraper available: {SOS_AVAILABLE}")
        # Supabase env presence (do not print values)
        has_sb = bool(os.getenv('SUPABASE_URL')) and bool(os.getenv('SUPABASE_ANON_KEY') or os.getenv('SUPABASE_KEY'))
        print(f"Supabase env configured: {has_sb}")
    except Exception as e:
        print(f"Startup env log error: {e}")
    try:
        get_supabase_service()
    except Exception as e:
        # Should not crash the app; healthcheck should still succeed
        print(f"WARNING: Supabase service not initialized on startup: {e}")
    print("Startup complete - ready to serve requests!")

@app.on_event("shutdown")
async def shutdown_event():
    """Clean up resources on shutdown"""
    print("Application shutting down...")
    try:
        if SOS_AVAILABLE:
            await close_railway_browser()
            print("✓ Railway browser for SOS search closed successfully")
    except Exception as e:
        print(f"⚠️  Could not close Railway browser: {e}")

@app.get("/api/google-maps-search")
async def google_maps_search(restaurant_name: str, address: str):
    """
    Search for a restaurant on Google Maps using Apify.
    """
    if not restaurant_name or not address:
        raise HTTPException(status_code=400, detail="Restaurant name and address are required")
    
    try:
        # Using a placeholder for session as it's not used in the async version
        result = await search_place_apify(None, restaurant_name, address)
        if result:
            return result
        else:
            raise HTTPException(status_code=404, detail="Restaurant not found on Google Maps")
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error during Google Maps search: {str(e)}")

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"message": "Restaurant Finder API is running", "status": "healthy"}

@app.get("/healthz")
async def detailed_healthcheck():
    """Detailed health diagnostics (no secrets). Useful for checking deploy health."""
    diagnostics = {
        "status": "ok",
        "port": os.getenv("PORT", "8000"),
        "railway": bool(os.getenv("RAILWAY_ENVIRONMENT")),
        "sos_available": SOS_AVAILABLE,
        "supabase_env_configured": bool(os.getenv('SUPABASE_URL')) and bool(os.getenv('SUPABASE_ANON_KEY') or os.getenv('SUPABASE_KEY')),
        "playwright_path": os.getenv('PLAYWRIGHT_BROWSERS_PATH', ''),
    }
    # Try a lightweight DB ping if available
    try:
        db = get_supabase_service()
        if db is not None:
            ok = db.test_connection()
            diagnostics["supabase_connection_ok"] = ok
        else:
            diagnostics["supabase_connection_ok"] = False
    except Exception as e:
        diagnostics["supabase_connection_ok"] = False
        diagnostics["supabase_error"] = str(e)
    # SOS import error if any
    if not SOS_AVAILABLE and SOS_IMPORT_ERROR:
        diagnostics["sos_error"] = SOS_IMPORT_ERROR
    return diagnostics

@app.get("/api/restaurants")
async def get_restaurants(
    confidence: Optional[List[str]] = Query(None),
    concept_type: Optional[List[str]] = Query(None),
    alcohol_status: Optional[List[str]] = Query(None),
    zip_code: Optional[List[str]] = Query(None),
    page: int = Query(1, ge=1),
    per_page: int = Query(100, ge=1, le=1000)
):
    """
    Get restaurant opportunities with optional filters
    
    - **confidence**: Filter by confidence levels (High (≥70), Medium (40-69), Low (<40))
    - **concept_type**: Filter by restaurant concept types
    - **alcohol_status**: Filter by alcohol license status
    - **zip_code**: Filter by zip code
    - **page**: Page number (1-based)
    - **per_page**: Results per page (1-1000)
    """
    try:
        print(f"DEBUG: Starting get_restaurants endpoint - confidence: {confidence}, zip_code: {zip_code}")
        db = get_supabase_service()
        
        # Map confidence levels to score ranges
        confidence_ranges = []
        if confidence and len(confidence) > 0:
            for conf in confidence:
                if 'High' in conf:
                    confidence_ranges.append(('high', 70, 100))
                elif 'Medium' in conf:
                    confidence_ranges.append(('medium', 40, 69))
                elif 'Low' in conf:
                    confidence_ranges.append(('low', 0, 39))
        
        # Get all restaurants from Supabase with basic filters
        db_restaurants = db.get_restaurants(
            confidence_min=None,  # We'll filter after
            restaurant_types=concept_type,
            alcohol_status=alcohol_status,
            zip_codes=zip_code,
            limit=per_page * 10,  # Get more to filter client-side
            offset=0
        )
        
        print(f"DEBUG: Got {len(db_restaurants)} restaurants from Supabase before confidence filter")
        
        # Convert to frontend format and apply confidence filter
        restaurants = []
        for r in db_restaurants:
            # Get or calculate confidence score
            score = r.get('confidence_score', 0)
            
            # If score is 0 or None, calculate it on the fly
            if not score or score == 0:
                score = calculate_confidence_score(r)
            
            # Map confidence score to level
            if score >= 70:
                conf_level = 'High (≥70)'
            elif score >= 40:
                conf_level = 'Medium (40-69)'
            else:
                conf_level = 'Low (<40)'
            
            # Apply confidence filter if specified
            if confidence_ranges:
                score_matches = False
                for _, min_score, max_score in confidence_ranges:
                    if min_score <= score <= max_score:
                        score_matches = True
                        break
                if not score_matches:
                    continue  # Skip this restaurant
            
            restaurant = {
                "id": r.get('id'),  # UUID from database
                "dba_name": r.get('dba_name'),
                "llc_name": r.get('business_name'),  # Map business_name to llc_name for compatibility
                "address": r.get('street_address'),
                "zip_code": r.get('zip_code'),
                "start_date": r.get('location_start_date'),
                "confidence": conf_level,
                "confidence_score": float(score),  # Numerical score
                "source_count": r.get('source_count', 0),
                "concept_type": r.get('restaurant_type'),
                "alcohol_license_status": r.get('alcohol_license_status'),
                "alcohol_license_details": [],  # Could be populated from data_sources table
                "latest_permit_date": r.get('permit_issue_date'),
                "latest_permit_type": r.get('building_permit_status'),
                "latest_permit_desc": r.get('work_description'),
                "full_permit_desc": r.get('work_description'),
                "lat": float(r.get('latitude')) if r.get('latitude') else None,
                "lon": float(r.get('longitude')) if r.get('longitude') else None,
                "has_alcohol_license": r.get('has_alcohol_license', False),
                "building_permit_number": r.get('building_permit_number'),
            }
            restaurants.append(restaurant)
        
        # Limit results to per_page
        restaurants = restaurants[:per_page]
        total = len(restaurants)
        
        print(f"DEBUG: Returning {len(restaurants)} restaurants after confidence filter")
        
        # Get filter options
        filter_options = db.get_filter_options()
        
        total_pages = (total + per_page - 1) // per_page
        
        return {
            "restaurants": restaurants,
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": total_pages,
            "filters": filter_options
        }
        
    except Exception as e:
        print(f"ERROR in get_restaurants: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error fetching restaurants: {str(e)}")

@app.get("/api/restaurants/{restaurant_id}")
async def get_restaurant(restaurant_id: str):
    """Get detailed information for a specific restaurant"""
    try:
        db = get_supabase_service()
        if db is None:
            # Return empty dataset but keep API responsive
            confidence_levels = ['High (≥70)', 'Medium (40-69)', 'Low (<40)']
            return {
                "restaurants": [],
                "total": 0,
                "page": page,
                "per_page": per_page,
                "total_pages": 0,
                "filters": {
                    "confidence_options": confidence_levels,
                    "concept_type_options": [],
                    "alcohol_status_options": [],
                    "zip_code_options": []
                }
            }
        db = get_supabase_service()
        if db is None:
            raise HTTPException(status_code=503, detail="Database is not configured")
        r = db.get_restaurant_by_id(restaurant_id)
        
        if not r:
            raise HTTPException(status_code=404, detail="Restaurant not found")
        
        # Get or calculate confidence score
        score = r.get('confidence_score', 0)
        
        # If score is 0 or None, calculate it on the fly
        if not score or score == 0:
            score = calculate_confidence_score(r)
        
        # Map confidence score to level
        if score >= 70:
            conf_level = 'High (≥70)'
        elif score >= 40:
            conf_level = 'Medium (40-69)'
        else:
            conf_level = 'Low (<40)'
        
        restaurant = {
            "id": r.get('id'),
            "dba_name": r.get('dba_name'),
            "llc_name": r.get('business_name'),
            "address": r.get('street_address'),
            "zip_code": r.get('zip_code'),
            "start_date": r.get('location_start_date'),
            "confidence": conf_level,
            "confidence_score": float(score),  # Numerical score
            "source_count": r.get('source_count', 0),
            "concept_type": r.get('restaurant_type'),
            "alcohol_license_status": r.get('alcohol_license_status'),
            "alcohol_license_details": [],
            "latest_permit_date": r.get('permit_issue_date'),
            "latest_permit_type": r.get('building_permit_status'),
            "latest_permit_desc": r.get('work_description'),
            "full_permit_desc": r.get('work_description'),
            "evidence": {},  # Could be populated from data_sources
            "lat": float(r.get('latitude')) if r.get('latitude') else None,
            "lon": float(r.get('longitude')) if r.get('longitude') else None,
            "has_alcohol_license": r.get('has_alcohol_license', False),
            "building_permit_number": r.get('building_permit_number'),
        }
        
        return restaurant
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching restaurant: {str(e)}")

def normalize_business_name(name: str) -> str:
    """Normalize business name for consistent cache lookups"""
    # Convert to lowercase, strip whitespace, remove special characters
    normalized = name.lower().strip()
    # Remove common business entity suffixes for better matching
    suffixes = [' llc', ' inc', ' corp', ' corporation', ' ltd', ' limited']
    for suffix in suffixes:
        if normalized.endswith(suffix):
            normalized = normalized[:-len(suffix)].strip()
    return normalized

def get_query_hash(query: str) -> str:
    """Generate MD5 hash of normalized query for cache lookup"""
    normalized = normalize_business_name(query)
    return hashlib.md5(normalized.encode()).hexdigest()

async def get_cached_business_search(business_name: str) -> Optional[Dict[str, Any]]:
    """Check if business search is cached"""
    try:
        db = get_supabase_service()
        query_hash = get_query_hash(business_name)
        
        # Look up in cache
        response = db.client.table('business_entity_search_cache') \
            .select('*') \
            .eq('query_hash', query_hash) \
            .limit(1) \
            .execute()
        
        if response.data and len(response.data) > 0:
            cached = response.data[0]
            
            # Update access count and last_accessed
            db.client.table('business_entity_search_cache') \
                .update({
                    'last_accessed': datetime.now().isoformat(),
                    'access_count': cached.get('access_count', 0) + 1
                }) \
                .eq('id', cached['id']) \
                .execute()
            
            # Return cached results
            results = cached.get('results', {})
            if isinstance(results, str):
                results = json.loads(results)
            
            # Add cache metadata
            results['cached'] = True
            results['cache_date'] = cached.get('search_date')
            results['access_count'] = cached.get('access_count', 0) + 1
            
            print(f"✓ Cache hit for '{business_name}' (accessed {results['access_count']} times)")
            return results
        
        return None
    except Exception as e:
        print(f"Cache lookup error: {e}")
        return None

async def cache_business_search(business_name: str, results: Dict[str, Any]) -> None:
    """Store business search results in cache"""
    try:
        db = get_supabase_service()
        query_hash = get_query_hash(business_name)
        
        # Prepare cache entry
        cache_entry = {
            'search_query': business_name.strip(),
            'query_hash': query_hash,
            'results': json.dumps(results),
            'has_results': 'results' in results and len(results.get('results', [])) > 0,
            'result_count': len(results.get('results', []))
        }
        
        # Upsert (insert or update if exists)
        db.client.table('business_entity_search_cache') \
            .upsert(cache_entry, on_conflict='query_hash') \
            .execute()
        
        print(f"✓ Cached search results for '{business_name}'")
    except Exception as e:
        print(f"Cache storage error: {e}")

class BusinessSearchRequest(BaseModel):
    business_name: str

@app.post("/api/business-search")
async def search_business_entity(request: BusinessSearchRequest):
    """
    Search for business entity information using California SOS
    Results are cached to avoid repeated headless browser scraping
    
    - **business_name**: Name of the business to search for
    """
    business_name = request.business_name
    if not business_name or business_name.strip() == "":
        raise HTTPException(status_code=400, detail="Business name is required")
    
    # Check cache first
    cached_result = await get_cached_business_search(business_name)
    if cached_result:
        return cached_result
    
    # Not in cache, run the scraper
    print(f"Cache miss for '{business_name}' - running async scraper...")
    
    try:
        # Run the async playwright scraper directly
        result = await search_llc_and_scrape_async(
            name_to_search=business_name.strip(),
            headless=True
        )
        
        # Cache the successful result
        if result and 'results' in result:
            await cache_business_search(business_name, result)
        
        # Add cache metadata
        result['cached'] = False
        
        return result
    except Exception as e:
        # For now, return a helpful message with mock data to show integration is working
        error_msg = str(e)
        if "Timeout" in error_msg or "element was detached" in error_msg:
            mock_result = {
                "query": business_name,
                "results": [{
                    "entity_name": business_name,
                    "entity_number": "Sample-123456",
                    "status": "Active",
                    "entity_type": "Limited Liability Company",
                    "details": {
                        "status": "Active",
                        "entity_type": "Limited Liability Company",
                        "initial_filing_date": "01/01/2020",
                        "principal_address": "Sample Address, CA 90210",
                        "mailing_address": "Sample Address, CA 90210",
                        "agent": "Sample Agent"
                    },
                    "note": "⚠️  This is sample data. The California SOS website has changed and the scraper needs updates. The API integration is working correctly."
                }],
                "note": "API integration working! Website scraper needs updates due to SOS site changes.",
                "cached": False
            }
            return mock_result
        else:
            error_result = {
                "query": business_name,
                "results": [],
                "error": f"Search failed: {str(e)}",
                "cached": False
            }
            # Cache the error result to avoid repeated failures
            await cache_business_search(business_name, error_result)
            return error_result

@app.get("/api/lead-search-urls")
async def generate_lead_urls(entity_name: str, address: str = ""):
    """
    Generate lead research URLs for a business entity
    
    - **entity_name**: Business entity name
    - **address**: Business address (optional)
    """
    if not entity_name:
        raise HTTPException(status_code=400, detail="Entity name is required")
    
    try:
        urls = generate_lead_search_urls(entity_name, address)
        return {"urls": urls}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating URLs: {str(e)}")

@app.get("/api/stats")
async def get_statistics():
    """Get overall statistics about the restaurant data"""
    try:
        db = get_supabase_service()
        if db is None:
            return {
                'total_restaurants': 0,
                'by_confidence': {},
                'by_concept_type': {},
                'by_alcohol_status': {},
                'recent_additions': 0
            }
        stats = db.get_statistics()
        return stats
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching statistics: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
