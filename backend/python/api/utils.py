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
    Calculate confidence score based on data completeness
    - Number of data sources (40 points max, 10 per source)
    - Has coordinates (20 points)
    - Has alcohol license (15 points)
    - Has building permit (15 points)
    - Recent data (10 points - within last 2 years)
    """
    score = 0.0
    
    # Multiple sources increase confidence (max 40 points)
    source_count = restaurant_data.get('source_count', 0)
    score += min(source_count * 10, 40)
    
    # Coordinates verified (20 points)
    if restaurant_data.get('latitude') and restaurant_data.get('longitude'):
        score += 20
    
    # Has alcohol license (15 points)
    if restaurant_data.get('has_alcohol_license'):
        score += 15
    
    # Has building permit (15 points)
    if restaurant_data.get('building_permit_number'):
        score += 15
    
    # Recent data (10 points - within last 2 years)
    start_date = restaurant_data.get('location_start_date')
    if start_date:
        try:
            from datetime import datetime
            if isinstance(start_date, str):
                start_date = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
            years_ago = (datetime.now(start_date.tzinfo) - start_date).days / 365.25
            if years_ago <= 2:
                score += 10
        except:
            pass
    
    return min(score, 100.0)
