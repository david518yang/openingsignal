"""
Utility functions for the Restaurant Finder API
"""
from typing import Dict
from urllib.parse import quote_plus


def generate_lead_search_urls(entity_name: str, address: str) -> Dict[str, str]:
    """Generate URLs for lead research."""
    query = quote_plus(f"{entity_name} {address} owner contact")
    entity_query = quote_plus(entity_name)
    
    return {
        "Google": f"https://www.google.com/search?q={query}",
        "LinkedIn": f"https://www.linkedin.com/search/results/all/?keywords={entity_query}",
        "OpenCorporates": f"https://opencorporates.com/companies?q={entity_query}"
    }


def calculate_confidence_score(restaurant_data: dict) -> float:
    """
    Calculate confidence score for restaurant establishment likelihood.
    
    Optimized for POS sales leads with balanced, distributed scoring.
    
    Scoring Components:
    1. Data Completeness (30 points) - Quality and completeness of data fields
    2. Business Legitimacy (25 points) - Permits, licenses, established status
    3. Timeline/Activity (25 points) - Recent activity and opening timeline
    4. Location Verification (20 points) - Geographic accuracy and address quality
    
    Returns: Confidence score 0-100 representing likelihood of a viable restaurant
    """
    import math
    from datetime import datetime, timedelta
    
    score = 0.0
    
    # 1. DATA COMPLETENESS (30 points max) - More accessible scoring
    completeness_score = 0.0
    
    # Core fields (required for any restaurant)
    core_fields = ['business_name', 'street_address', 'city', 'zip_code']
    core_complete = sum(1 for field in core_fields if restaurant_data.get(field)) / len(core_fields)
    completeness_score += core_complete * 8  # 0-8 points
    
    # Enhanced info fields (better quality)
    enhanced_fields = ['dba_name', 'mailing_address', 'location_account']
    enhanced_complete = sum(1 for field in enhanced_fields if restaurant_data.get(field)) / len(enhanced_fields)
    completeness_score += enhanced_complete * 6  # 0-6 points
    
    # Data source corroboration (0-16 points) - Multiple sources significantly boost confidence
    source_count = restaurant_data.get('source_count', 0)
    source_multiplier = min(source_count * 4, 16)
    completeness_score += source_multiplier
    
    score += min(completeness_score, 30)
    
    # 2. BUSINESS LEGITIMACY (25 points max) - Permits and official registration
    legitimacy_score = 0.0
    
    # Valid business registration (8 points) - All in database have this
    if restaurant_data.get('location_account'):
        legitimacy_score += 8
    
    # Alcohol license - strongest indicator of food service intent (10 points)
    if restaurant_data.get('has_alcohol_license'):
        legitimacy_score += 10
        # Status matters
        alcohol_status = restaurant_data.get('alcohol_license_status')
        if alcohol_status == "active":
            legitimacy_score += 3  # +3 for active status
        elif alcohol_status == "issued":
            legitimacy_score += 2
    
    # Building/construction permit - shows active development (7 points)
    if restaurant_data.get('building_permit_number'):
        legitimacy_score += 7
        # Construction value indicates scale/seriousness
        construction_value = restaurant_data.get('construction_valuation', 0)
        if construction_value:
            if construction_value > 500000:
                legitimacy_score += 2  # Major renovation/new build
            elif construction_value > 100000:
                legitimacy_score += 1.5
            elif construction_value > 50000:
                legitimacy_score += 1
    
    # NAICS code validation (food service) - 2 bonus points for valid classification
    naics_code = restaurant_data.get('naics_code')
    naics_desc = restaurant_data.get('naics_description', '')
    if naics_code and naics_desc:
        # Check if it's food-related
        food_keywords = ['food', 'restaurant', 'cafe', 'bakery', 'bar', 'beverage']
        if any(keyword in naics_desc.lower() for keyword in food_keywords):
            legitimacy_score += 2
    
    score += min(legitimacy_score, 25)
    
    # 3. TIMELINE & ACTIVITY (25 points max) - Recent activity boosts confidence
    timeline_score = 0.0
    
    # Location start date scoring (0-15 points) - More generous distribution
    start_date = restaurant_data.get('location_start_date')
    if start_date:
        try:
            if isinstance(start_date, str):
                start_date = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
            
            now = datetime.now(start_date.tzinfo) if start_date.tzinfo else datetime.now()
            days_diff = (start_date - now).days
            
            if days_diff > 0:  # Future opening
                if days_diff <= 30:
                    timeline_score += 15  # Imminent opening
                elif days_diff <= 60:
                    timeline_score += 12
                elif days_diff <= 90:
                    timeline_score += 10
                elif days_diff <= 180:
                    timeline_score += 7
                elif days_diff <= 365:
                    timeline_score += 5
                else:
                    timeline_score += 2
            else:  # Past opening (already established)
                days_past = abs(days_diff)
                if days_past <= 30:
                    timeline_score += 14  # Very recently opened
                elif days_past <= 90:
                    timeline_score += 12
                elif days_past <= 180:
                    timeline_score += 10
                elif days_past <= 365:
                    timeline_score += 8
                elif days_past <= 730:
                    timeline_score += 6
                else:
                    timeline_score += 4  # Established for 2+ years
                    
        except Exception:
            timeline_score += 7  # Moderate if parse fails
    else:
        # No start date - still give decent score for other signals
        timeline_score += 6
    
    # Recent permit activity (0-10 points) - Shows ongoing investment
    permit_date = restaurant_data.get('permit_issue_date')
    if permit_date:
        try:
            if isinstance(permit_date, str):
                permit_date = datetime.fromisoformat(permit_date.replace('Z', '+00:00'))
            days_since_permit = (datetime.now(permit_date.tzinfo) - permit_date).days
            if days_since_permit <= 30:
                timeline_score += 10  # Very recent activity
            elif days_since_permit <= 90:
                timeline_score += 8
            elif days_since_permit <= 180:
                timeline_score += 6
            elif days_since_permit <= 365:
                timeline_score += 4
            elif days_since_permit <= 730:
                timeline_score += 2
        except Exception:
            pass
    
    # Last inspection date (0-5 bonus points) - Shows active operations
    inspection_date = restaurant_data.get('last_inspection_date')
    if inspection_date:
        try:
            if isinstance(inspection_date, str):
                inspection_date = datetime.fromisoformat(inspection_date.replace('Z', '+00:00'))
            days_since_inspection = (datetime.now(inspection_date.tzinfo) - inspection_date).days
            if days_since_inspection <= 365:
                timeline_score += 5
            elif days_since_inspection <= 730:
                timeline_score += 3
            elif days_since_inspection <= 1095:
                timeline_score += 1
        except Exception:
            pass
    
    score += min(timeline_score, 25)
    
    # 4. LOCATION VERIFICATION (20 points max) - Accuracy and completeness
    location_score = 0.0
    
    # Verified coordinates (12 points) - Critical for geo-targeting
    latitude = restaurant_data.get('latitude')
    longitude = restaurant_data.get('longitude')
    if latitude and longitude:
        location_score += 12
        # Bonus for coordinates matching LA metro area (33.5 to 34.5 latitude)
        if 33.5 <= latitude <= 34.5 and -118.8 <= longitude <= -117.5:
            location_score += 3  # Valid LA location
    else:
        location_score += 2  # Even without coords, address exists
    
    # Complete address information (8 points)
    address_fields = ['street_address', 'city', 'zip_code']
    complete_address_fields = sum(1 for field in address_fields if restaurant_data.get(field))
    location_score += (complete_address_fields / len(address_fields)) * 8
    
    score += min(location_score, 20)
    
    # BONUS: Consistency checks (up to 5 points)
    # High-confidence restaurants show consistency across data
    bonus = 0
    
    # Mailing address exists and is different from location (suggests established business)
    mailing = restaurant_data.get('mailing_address')
    street = restaurant_data.get('street_address')
    if mailing and mailing != street:
        bonus += 2
    
    # Has multiple data sources (already counted above but bonus for synergy)
    if source_count >= 3:
        bonus += 1
    
    # Has both permit and license (shows serious food operation)
    if restaurant_data.get('has_alcohol_license') and restaurant_data.get('building_permit_number'):
        bonus += 1
    
    # Has recognized restaurant type classification
    restaurant_type = restaurant_data.get('restaurant_type', 'unknown')
    if restaurant_type not in ['unknown', None]:
        bonus += 1
    
    score += bonus
    
    final_score = min(score, 100.0)
    return max(0.0, final_score)
