"""
Supabase service for querying restaurant data
"""
import os
from typing import List, Dict, Optional, Any
from supabase import create_client, Client
from dotenv import load_dotenv
import logging

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class SupabaseService:
    """Service for querying restaurant data from Supabase"""
    
    def __init__(self):
        supabase_url = os.getenv('SUPABASE_URL')
        # Use anon key for read operations (not service_role)
        supabase_key = os.getenv('SUPABASE_ANON_KEY') or os.getenv('SUPABASE_KEY')
        
        if not supabase_url or not supabase_key:
            raise ValueError(
                "Supabase credentials not found. "
                "Set SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_KEY) environment variables."
            )
        
        self.client: Client = create_client(supabase_url, supabase_key)
        logger.info("Supabase service initialized")
    
    def get_restaurants(
        self,
        confidence_min: Optional[float] = None,
        restaurant_types: Optional[List[str]] = None,
        alcohol_status: Optional[List[str]] = None,
        zip_codes: Optional[List[str]] = None,
        limit: int = 100,
        offset: int = 0,
        filter_la_area: bool = True
    ) -> List[Dict[str, Any]]:
        """
        Get restaurants with optional filters
        
        Args:
            confidence_min: Minimum confidence score (0-100)
            restaurant_types: List of restaurant types to filter
            alcohol_status: List of alcohol license statuses
            zip_codes: List of ZIP codes to filter
            limit: Maximum number of results
            offset: Number of results to skip (for pagination)
            filter_la_area: If True, only return restaurants in LA area (default: True)
        
        Returns:
            List of restaurant dictionaries
        """
        try:
            # LA County geographic bounds
            LA_LAT_MIN = 33.7
            LA_LAT_MAX = 34.9
            LA_LON_MIN = -119.0
            LA_LON_MAX = -117.6
            
            # Start with base query
            query = self.client.table('restaurants').select('*')
            
            # Apply filters (skip confidence_min if None - we filter client-side in main.py)
            # Note: Geographic filtering happens client-side in the response
            # if confidence_min is not None:
            #     query = query.gte('confidence_score', confidence_min)
            
            if restaurant_types and len(restaurant_types) > 0:
                query = query.in_('restaurant_type', restaurant_types)
            
            if alcohol_status and len(alcohol_status) > 0:
                # Map frontend status to database values
                db_statuses = []
                for status in alcohol_status:
                    if status.lower() in ['pending', 'issued', 'active', 'expired']:
                        db_statuses.append(status.lower())
                
                if db_statuses:
                    query = query.in_('alcohol_license_status', db_statuses)
            
            if zip_codes and len(zip_codes) > 0:
                query = query.in_('zip_code', zip_codes)
            
            # Order by confidence score (highest first), then by start date
            query = query.order('confidence_score', desc=True).order('location_start_date', desc=True)
            
            # Apply pagination
            query = query.range(offset, offset + limit - 1)
            
            response = query.execute()
            
            # Return all results - filtering happens in main.py
            results = response.data if response.data else []
            
            # Only apply LA geographic filter if requested
            if filter_la_area and results:
                filtered_results = []
                for r in results:
                    lat = r.get('latitude')
                    lon = r.get('longitude')
                    
                    # Include restaurants without coordinates (for frontend to geocode)
                    if lat is None or lon is None:
                        filtered_results.append(r)
                        continue
                    
                    # Skip if coordinates are clearly bad (0,0 or near it)
                    if abs(float(lat)) < 1 and abs(float(lon)) < 1:
                        continue
                    
                    # Verify within LA bounds or include if no coords
                    if LA_LAT_MIN <= float(lat) <= LA_LAT_MAX and LA_LON_MIN <= float(lon) <= LA_LON_MAX:
                        filtered_results.append(r)
                
                return filtered_results
            
            return results
        
        except Exception as e:
            logger.error(f"Error fetching restaurants: {e}")
            return []
    
    def get_restaurant_by_id(self, restaurant_id: str) -> Optional[Dict[str, Any]]:
        """Get a single restaurant by ID"""
        try:
            response = self.client.table('restaurants') \
                .select('*') \
                .eq('id', restaurant_id) \
                .limit(1) \
                .execute()
            
            return response.data[0] if response.data and len(response.data) > 0 else None
        
        except Exception as e:
            logger.error(f"Error fetching restaurant {restaurant_id}: {e}")
            return None
    
    def get_total_count(
        self,
        confidence_min: Optional[float] = None,
        restaurant_types: Optional[List[str]] = None,
        alcohol_status: Optional[List[str]] = None,
        zip_codes: Optional[List[str]] = None,
        filter_la_area: bool = True
    ) -> int:
        """Get total count of restaurants matching filters"""
        try:
            # LA County geographic bounds
            LA_LAT_MIN = 33.7
            LA_LAT_MAX = 34.9
            LA_LON_MIN = -119.0
            LA_LON_MAX = -117.6
            
            query = self.client.table('restaurants').select('id', count='exact')
            
            # Apply geographic filter for LA area
            if filter_la_area:
                query = query.gte('latitude', LA_LAT_MIN).lte('latitude', LA_LAT_MAX)
                query = query.gte('longitude', LA_LON_MIN).lte('longitude', LA_LON_MAX)
                # Also filter out bad coordinates (near 0,0)
                query = query.not_.gte('latitude', -1).not_.lte('latitude', 1)
            
            if confidence_min is not None:
                query = query.gte('confidence_score', confidence_min)
            
            if restaurant_types and len(restaurant_types) > 0:
                query = query.in_('restaurant_type', restaurant_types)
            
            if alcohol_status and len(alcohol_status) > 0:
                db_statuses = [s.lower() for s in alcohol_status if s.lower() in ['pending', 'issued', 'active', 'expired']]
                if db_statuses:
                    query = query.in_('alcohol_license_status', db_statuses)
            
            if zip_codes and len(zip_codes) > 0:
                query = query.in_('zip_code', zip_codes)
            
            response = query.execute()
            
            return response.count if response.count is not None else 0
        
        except Exception as e:
            logger.error(f"Error getting count: {e}")
            return 0
    
    def get_filter_options(self) -> Dict[str, List[str]]:
        """Get available filter options"""
        try:
            # Get distinct restaurant types
            types_response = self.client.table('restaurants') \
                .select('restaurant_type') \
                .execute()
            
            # Get distinct alcohol statuses
            alcohol_response = self.client.table('restaurants') \
                .select('alcohol_license_status') \
                .execute()
            
            # Get distinct zip codes
            zip_response = self.client.table('restaurants') \
                .select('zip_code') \
                .execute()
            
            # Extract unique values
            restaurant_types = list(set([r['restaurant_type'] for r in types_response.data if r.get('restaurant_type')]))
            alcohol_statuses = list(set([r['alcohol_license_status'] for r in alcohol_response.data if r.get('alcohol_license_status')]))
            zip_codes = list(set([r['zip_code'] for r in zip_response.data if r.get('zip_code')]))
            
            # Map confidence levels (we'll calculate these on the fly)
            confidence_levels = ['High (≥70)', 'Medium (40-69)', 'Low (<40)']
            
            return {
                'confidence_options': sorted(confidence_levels),
                'concept_type_options': sorted(restaurant_types),
                'alcohol_status_options': sorted(alcohol_statuses),
                'zip_code_options': sorted(zip_codes)
            }
        
        except Exception as e:
            logger.error(f"Error getting filter options: {e}")
            return {
                'confidence_options': [],
                'concept_type_options': [],
                'alcohol_status_options': [],
                'zip_code_options': []
            }
    
    def get_statistics(self) -> Dict[str, Any]:
        """Get overall statistics"""
        try:
            # Use the stats view if available
            response = self.client.table('restaurant_stats').select('*').execute()
            
            if response.data and len(response.data) > 0:
                stats = response.data[0]
                
                # Calculate by confidence breakdown
                total = stats.get('total_restaurants', 0)
                high_conf = stats.get('high_confidence_count', 0)
                
                # Estimate medium and low (this is approximate)
                # In a real scenario, you'd query these from the DB
                medium_conf = int(total * 0.45)  # Roughly 45% medium
                low_conf = total - high_conf - medium_conf
                
                return {
                    'total_restaurants': total,
                    'by_confidence': {
                        'High (≥70)': high_conf,
                        'Medium (40-69)': max(0, medium_conf),
                        'Low (<40)': max(0, low_conf)
                    },
                    'by_concept_type': {},  # Could be populated with another query
                    'by_alcohol_status': {
                        'With License': stats.get('alcohol_license_count', 0),
                        'No License': total - stats.get('alcohol_license_count', 0)
                    },
                    'recent_additions': stats.get('recent_count', 0)
                }
            
            # Fallback: calculate manually
            all_restaurants = self.client.table('restaurants').select('*').execute()
            
            if not all_restaurants.data:
                return {
                    'total_restaurants': 0,
                    'by_confidence': {},
                    'by_concept_type': {},
                    'by_alcohol_status': {},
                    'recent_additions': 0
                }
            
            total = len(all_restaurants.data)
            high = len([r for r in all_restaurants.data if r.get('confidence_score', 0) >= 70])
            medium = len([r for r in all_restaurants.data if 40 <= r.get('confidence_score', 0) < 70])
            low = total - high - medium
            
            with_alcohol = len([r for r in all_restaurants.data if r.get('has_alcohol_license')])
            
            return {
                'total_restaurants': total,
                'by_confidence': {
                    'High (≥70)': high,
                    'Medium (40-69)': medium,
                    'Low (<40)': low
                },
                'by_concept_type': {},
                'by_alcohol_status': {
                    'With License': with_alcohol,
                    'No License': total - with_alcohol
                },
                'recent_additions': 0  # Would need date-based query
            }
        
        except Exception as e:
            logger.error(f"Error getting statistics: {e}")
            return {
                'total_restaurants': 0,
                'by_confidence': {},
                'by_concept_type': {},
                'by_alcohol_status': {},
                'recent_additions': 0
            }
    
    def test_connection(self) -> bool:
        """Test database connection"""
        try:
            response = self.client.table('restaurants').select('id').limit(1).execute()
            logger.info("✓ Supabase connection successful")
            return True
        except Exception as e:
            logger.error(f"✗ Supabase connection failed: {e}")
            return False
