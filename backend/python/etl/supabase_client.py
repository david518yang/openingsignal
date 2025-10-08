"""
Supabase integration layer
Handles all database operations for the ETL pipeline
"""
import os
from typing import List, Dict, Optional
from datetime import datetime
import logging
from supabase import create_client, Client
from dotenv import load_dotenv

from models import Restaurant, DataSourceRecord

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()


class SupabaseManager:
    """
    Manages all Supabase database operations
    """
    
    def __init__(self, supabase_url: Optional[str] = None, supabase_key: Optional[str] = None):
        """
        Initialize Supabase client
        
        Args:
            supabase_url: Supabase project URL (or set SUPABASE_URL env var)
            supabase_key: Supabase API key (or set SUPABASE_KEY env var)
        """
        self.url = supabase_url or os.getenv('SUPABASE_URL')
        self.key = supabase_key or os.getenv('SUPABASE_KEY')
        
        if not self.url or not self.key:
            raise ValueError(
                "Supabase credentials not found. "
                "Set SUPABASE_URL and SUPABASE_KEY environment variables."
            )
        
        self.client: Client = create_client(self.url, self.key)
        logger.info("Supabase client initialized")
    
    def insert_restaurants(self, restaurants: List[Restaurant], 
                          batch_size: int = 100) -> Dict[str, int]:
        """
        Insert restaurants into database with batch processing
        
        Args:
            restaurants: List of Restaurant objects to insert
            batch_size: Number of records per batch
        
        Returns:
            Dictionary with success/failure counts
        """
        logger.info(f"Inserting {len(restaurants)} restaurants...")
        
        success_count = 0
        failure_count = 0
        updated_count = 0
        
        for i in range(0, len(restaurants), batch_size):
            batch = restaurants[i:i + batch_size]
            logger.info(f"Processing batch {i//batch_size + 1}/{(len(restaurants)-1)//batch_size + 1}")
            
            for restaurant in batch:
                try:
                    # Check if restaurant already exists (by address + zip)
                    existing = self._find_existing_restaurant(
                        restaurant.street_address,
                        restaurant.zip_code
                    )
                    
                    if existing:
                        # Update existing record
                        self._update_restaurant(existing['id'], restaurant)
                        updated_count += 1
                    else:
                        # Insert new record
                        self._insert_restaurant(restaurant)
                        success_count += 1
                
                except Exception as e:
                    logger.error(f"Error processing restaurant {restaurant.business_name}: {e}")
                    failure_count += 1
        
        logger.info(f"Insert complete: {success_count} inserted, {updated_count} updated, {failure_count} failed")
        
        return {
            'inserted': success_count,
            'updated': updated_count,
            'failed': failure_count
        }
    
    def _find_existing_restaurant(self, address: str, zip_code: str) -> Optional[Dict]:
        """Find existing restaurant by address and ZIP"""
        try:
            response = self.client.table('restaurants') \
                .select('id') \
                .eq('street_address', address) \
                .eq('zip_code', zip_code) \
                .limit(1) \
                .execute()
            
            if response.data and len(response.data) > 0:
                return response.data[0]
            
            return None
        
        except Exception as e:
            logger.warning(f"Error checking for existing restaurant: {e}")
            return None
    
    def _insert_restaurant(self, restaurant: Restaurant) -> Dict:
        """Insert a single restaurant record"""
        # Prepare restaurant data
        restaurant_data = self._restaurant_to_dict(restaurant)
        
        # Insert main restaurant record
        response = self.client.table('restaurants').insert(restaurant_data).execute()
        
        if not response.data or len(response.data) == 0:
            raise Exception("Insert failed: No data returned")
        
        restaurant_id = response.data[0]['id']
        
        # Insert data sources
        if restaurant.data_sources:
            self._insert_data_sources(restaurant_id, restaurant.data_sources)
        
        logger.debug(f"Inserted restaurant: {restaurant.business_name} (ID: {restaurant_id})")
        
        return response.data[0]
    
    def _update_restaurant(self, restaurant_id: str, restaurant: Restaurant) -> Dict:
        """Update an existing restaurant record"""
        restaurant_data = self._restaurant_to_dict(restaurant, include_id=False)
        
        # Update main restaurant record
        response = self.client.table('restaurants') \
            .update(restaurant_data) \
            .eq('id', restaurant_id) \
            .execute()
        
        # Update data sources (delete old, insert new)
        if restaurant.data_sources:
            # Delete existing data sources
            self.client.table('restaurant_data_sources') \
                .delete() \
                .eq('restaurant_id', restaurant_id) \
                .execute()
            
            # Insert new data sources
            self._insert_data_sources(restaurant_id, restaurant.data_sources)
        
        logger.debug(f"Updated restaurant: {restaurant.business_name} (ID: {restaurant_id})")
        
        return response.data[0] if response.data else {}
    
    def _insert_data_sources(self, restaurant_id: str, data_sources: List[DataSourceRecord]):
        """Insert data source records for a restaurant"""
        source_data = [
            {
                'restaurant_id': restaurant_id,
                'source': ds.source,
                'record_id': ds.record_id,
                'confidence': ds.confidence,
                'matched_on': ds.matched_on
            }
            for ds in data_sources
        ]
        
        try:
            self.client.table('restaurant_data_sources').insert(source_data).execute()
        except Exception as e:
            logger.warning(f"Error inserting data sources: {e}")
    
    def _restaurant_to_dict(self, restaurant: Restaurant, include_id: bool = False) -> Dict:
        """Convert Restaurant object to dictionary for database insertion"""
        data = {
            'business_name': restaurant.business_name,
            'dba_name': restaurant.dba_name,
            'restaurant_type': restaurant.restaurant_type,
            'street_address': restaurant.street_address,
            'city': restaurant.city,
            'zip_code': restaurant.zip_code,
            'latitude': restaurant.latitude,
            'longitude': restaurant.longitude,
            'mailing_address': restaurant.mailing_address,
            'location_account': restaurant.location_account,
            'has_alcohol_license': restaurant.has_alcohol_license,
            'alcohol_license_number': restaurant.alcohol_license_number,
            'alcohol_license_status': restaurant.alcohol_license_status,
            'building_permit_number': restaurant.building_permit_number,
            'building_permit_status': restaurant.building_permit_status,
            'location_start_date': restaurant.location_start_date.isoformat() if restaurant.location_start_date else None,
            'location_end_date': restaurant.location_end_date.isoformat() if restaurant.location_end_date else None,
            'permit_issue_date': restaurant.permit_issue_date.isoformat() if restaurant.permit_issue_date else None,
            'last_inspection_date': restaurant.last_inspection_date.isoformat() if restaurant.last_inspection_date else None,
            'construction_valuation': float(restaurant.construction_valuation) if restaurant.construction_valuation else None,
            'work_description': restaurant.work_description,
            'naics_code': restaurant.naics_code,
            'naics_description': restaurant.naics_description,
            'council_district': restaurant.council_district,
            'confidence_score': float(restaurant.confidence_score),
            'source_count': restaurant.source_count
        }
        
        if include_id and restaurant.id:
            data['id'] = restaurant.id
        
        # Remove None values to avoid database errors
        return {k: v for k, v in data.items() if v is not None}
    
    def get_stats(self) -> Dict:
        """Get database statistics"""
        try:
            total = self.client.table('restaurants').select('id', count='exact').execute()
            
            high_confidence = self.client.table('restaurants') \
                .select('id', count='exact') \
                .gte('confidence_score', 70) \
                .execute()
            
            with_alcohol = self.client.table('restaurants') \
                .select('id', count='exact') \
                .eq('has_alcohol_license', True) \
                .execute()
            
            return {
                'total_restaurants': total.count,
                'high_confidence': high_confidence.count,
                'with_alcohol_license': with_alcohol.count
            }
        
        except Exception as e:
            logger.error(f"Error fetching stats: {e}")
            return {}
    
    def clear_all_data(self):
        """
        WARNING: Deletes all restaurant data from database
        Use with caution - for development/testing only
        """
        logger.warning("CLEARING ALL RESTAURANT DATA FROM DATABASE")
        
        try:
            # Delete all restaurants (cascade will delete data sources)
            self.client.table('restaurants').delete().neq('id', '00000000-0000-0000-0000-000000000000').execute()
            logger.info("All data cleared")
        
        except Exception as e:
            logger.error(f"Error clearing data: {e}")
    
    def test_connection(self) -> bool:
        """Test database connection"""
        try:
            response = self.client.table('restaurants').select('id').limit(1).execute()
            logger.info("✓ Supabase connection successful")
            return True
        
        except Exception as e:
            logger.error(f"✗ Supabase connection failed: {e}")
            return False
