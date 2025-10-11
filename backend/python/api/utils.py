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
    Calculate confidence score for restaurant opening likelihood optimized for POS sales.
    
    Scoring Components:
    1. Timeline Confidence (40 points max) - Nonlinear scoring based on proximity to opening date
    2. Data Quality (25 points max) - Multiple corroborated sources
    3. Business Signals (20 points max) - Permits, licenses, construction activity
    4. Location Verification (15 points max) - Verified coordinates and address
    
    Returns: Confidence score 0-100 representing likelihood of restaurant opening soon
    """
    import math
    from datetime import datetime, timedelta
    
    score = 0.0
    
    # 1. Timeline Confidence (40 points max) - More forgiving scoring
    start_date = restaurant_data.get('location_start_date')
    if start_date:
        try:
            if isinstance(start_date, str):
                start_date = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
            
            now = datetime.now(start_date.tzinfo) if start_date.tzinfo else datetime.now()
            days_diff = (start_date - now).days
            
            if days_diff > 0:  # Future opening date
                # More forgiving exponential boost as opening date approaches
                # Peak confidence extends to 90 days before opening
                if days_diff <= 30:
                    # Very high confidence for imminent openings
                    timeline_score = 40 * (1 - (days_diff / 30) * 0.15)  # 34-40 points
                elif days_diff <= 90:
                    # High confidence for near-term openings (more forgiving)
                    timeline_score = 38 * math.exp(-(days_diff - 30) / 90)  # ~25-38 points
                elif days_diff <= 180:
                    # Moderate confidence for medium-term openings
                    timeline_score = 30 * math.exp(-(days_diff - 90) / 120)  # ~18-30 points
                elif days_diff <= 365:
                    # Lower confidence for long-term openings (less penalty)
                    timeline_score = 20 * math.exp(-(days_diff - 180) / 200)  # ~12-20 points
                elif days_diff <= 730:
                    # Distant openings still get some credit
                    timeline_score = 12 * math.exp(-(days_diff - 365) / 365)  # ~6-12 points
                else:
                    # Very distant openings - minimal but not zero
                    timeline_score = 8 * math.exp(-(days_diff - 730) / 730)  # ~3-8 points
            else:
                # Past opening date - more forgiving for recent openings
                days_past = abs(days_diff)
                if days_past <= 30:
                    # Recently opened - high confidence for immediate POS needs
                    timeline_score = 38
                elif days_past <= 90:
                    # Recently opened - good confidence
                    timeline_score = 30
                elif days_past <= 180:
                    # Moderately old - decent confidence
                    timeline_score = 22
                elif days_past <= 365:
                    # Old opening - moderate confidence (less penalty)
                    timeline_score = 15
                elif days_past <= 730:
                    # Older opening - some confidence
                    timeline_score = 10
                else:
                    # Very old opening - minimal confidence
                    timeline_score = 6
            
            score += max(0, min(timeline_score, 40))
            
        except Exception:
            # If date parsing fails, give reasonable timeline score instead of minimal
            score += 15
    else:
        # No start date - give moderate score instead of zero
        score += 20
    
    # 2. Data Quality (25 points max) - Multiple corroborated sources
    source_count = restaurant_data.get('source_count', 0)
    if source_count >= 4:
        data_quality_score = 25  # Excellent corroboration
    elif source_count == 3:
        data_quality_score = 20  # Good corroboration
    elif source_count == 2:
        data_quality_score = 15  # Moderate corroboration
    elif source_count == 1:
        data_quality_score = 8   # Single source
    else:
        data_quality_score = 0   # No sources
    
    score += data_quality_score
    
    # 3. Business Signals (20 points max) - Permits, licenses, construction
    business_signals = 0
    
    # Alcohol license (8 points) - Strong indicator of restaurant intent
    if restaurant_data.get('has_alcohol_license'):
        business_signals += 8
    
    # Building permit (7 points) - Construction activity
    if restaurant_data.get('building_permit_number'):
        business_signals += 7
        
        # Additional points for high-value construction
        construction_value = restaurant_data.get('construction_valuation', 0)
        if construction_value and construction_value > 100000:  # $100k+ construction
            business_signals += 3
        elif construction_value and construction_value > 50000:   # $50k+ construction
            business_signals += 2
        elif construction_value and construction_value > 10000:  # $10k+ construction
            business_signals += 1
    
    # Recent permit activity (5 points) - Active development
    permit_date = restaurant_data.get('permit_issue_date')
    if permit_date:
        try:
            if isinstance(permit_date, str):
                permit_date = datetime.fromisoformat(permit_date.replace('Z', '+00:00'))
            days_since_permit = (datetime.now(permit_date.tzinfo) - permit_date).days
            if days_since_permit <= 90:  # Recent permit activity
                business_signals += 5
            elif days_since_permit <= 180:
                business_signals += 3
            elif days_since_permit <= 365:
                business_signals += 1
        except Exception:
            pass
    
    score += min(business_signals, 20)
    
    # 4. Location Verification (15 points max) - Verified coordinates and address
    location_score = 0
    
    # Verified coordinates (10 points)
    if restaurant_data.get('latitude') and restaurant_data.get('longitude'):
        location_score += 10
    
    # Complete address information (5 points)
    address_fields = ['street_address', 'city', 'zip_code']
    complete_address_fields = sum(1 for field in address_fields if restaurant_data.get(field))
    location_score += (complete_address_fields / len(address_fields)) * 5
    
    score += location_score
    
    return min(score, 100.0)
