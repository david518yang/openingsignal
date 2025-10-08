"""
Data matching and corroboration engine
Matches records across different data sources based on multiple criteria
"""
from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass
from datetime import datetime
import logging

from models import (
    Restaurant, RestaurantMatch, DataSourceRecord, DataSource,
    AlcoholPermit, BuildingPermit, HealthInspection, BusinessRegistry,
    RestaurantType, LicenseStatus
)
from data_cleaner import (
    AddressCleaner, BusinessNameCleaner, ZipCodeCleaner, CoordinateCleaner
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@dataclass
class MatchCandidate:
    """Represents a potential match between records"""
    source: DataSource
    record: any
    match_score: float
    matched_fields: List[str]


class DataMatcher:
    """
    Core matching engine that corroborates data across sources
    """
    
    def __init__(self, 
                 address_threshold: float = 80.0,
                 name_threshold: float = 70.0,
                 coordinate_threshold_meters: float = 100.0):
        """
        Initialize matcher with thresholds
        
        Args:
            address_threshold: Minimum similarity score for address matching (0-100)
            name_threshold: Minimum similarity score for name matching (0-100)
            coordinate_threshold_meters: Maximum distance for coordinate matching
        """
        self.address_threshold = address_threshold
        self.name_threshold = name_threshold
        self.coordinate_threshold_meters = coordinate_threshold_meters
        
        self.address_cleaner = AddressCleaner()
        self.name_cleaner = BusinessNameCleaner()
        self.zip_cleaner = ZipCodeCleaner()
        self.coord_cleaner = CoordinateCleaner()
    
    def match_records(self,
                     alcohol_permits: List[AlcoholPermit],
                     building_permits: List[BuildingPermit],
                     health_inspections: List[HealthInspection],
                     business_registry: List[BusinessRegistry]) -> List[Restaurant]:
        """
        Main matching function that corroborates all data sources
        
        Returns:
            List of unified Restaurant objects with corroborated data
        """
        logger.info("Starting data matching and corroboration...")
        
        # Start with business registry as the base (most comprehensive)
        restaurants = []
        
        # Process business registry records as base
        for biz_record in business_registry:
            restaurant = self._create_restaurant_from_business_registry(biz_record)
            
            # Try to match with other sources
            matches = {
                'alcohol': self._find_alcohol_match(biz_record, alcohol_permits),
                'building': self._find_building_match(biz_record, building_permits),
                'health': self._find_health_match(biz_record, health_inspections)
            }
            
            # Merge data from matches
            restaurant = self._merge_matches(restaurant, matches)
            
            # Calculate confidence score
            restaurant.confidence_score = restaurant.calculate_confidence_score()
            
            restaurants.append(restaurant)
        
        # Process alcohol permits not matched to business registry
        unmatched_alcohol = self._find_unmatched_alcohol(alcohol_permits, restaurants)
        for alcohol_record in unmatched_alcohol:
            restaurant = self._create_restaurant_from_alcohol(alcohol_record)
            
            # Try to match with building and health
            building_match = self._find_building_match_by_address(
                alcohol_record.premise_address, 
                alcohol_record.premise_zip,
                building_permits
            )
            
            if building_match:
                restaurant = self._merge_building_data(restaurant, building_match)
            
            restaurant.confidence_score = restaurant.calculate_confidence_score()
            restaurants.append(restaurant)
        
        # Process building permits not matched anywhere
        unmatched_building = self._find_unmatched_building(building_permits, restaurants)
        for building_record in unmatched_building:
            restaurant = self._create_restaurant_from_building(building_record)
            restaurant.confidence_score = restaurant.calculate_confidence_score()
            restaurants.append(restaurant)
        
        logger.info(f"Created {len(restaurants)} unified restaurant records")
        return restaurants
    
    def _create_restaurant_from_business_registry(self, record: BusinessRegistry) -> Restaurant:
        """Create a Restaurant object from business registry data"""
        # Determine restaurant type from NAICS
        restaurant_type = self._determine_restaurant_type(record.naics_description)
        
        restaurant = Restaurant(
            business_name=record.business_name,
            dba_name=record.dba_name,
            restaurant_type=restaurant_type,
            street_address=record.street_address,
            city=record.city,
            zip_code=self.zip_cleaner.standardize(record.zip_code),
            latitude=record.latitude,
            longitude=record.longitude,
            location_account=record.location_account,
            location_start_date=record.location_start_date,
            location_end_date=record.location_end_date,
            naics_code=record.naics_code,
            naics_description=record.naics_description,
            council_district=record.council_district,
            data_sources=[
                DataSourceRecord(
                    source=DataSource.BUSINESS_REGISTRY,
                    record_id=record.location_account,
                    confidence=1.0,
                    matched_on=["primary_source"]
                )
            ],
            source_count=1
        )
        
        return restaurant
    
    def _create_restaurant_from_alcohol(self, record: AlcoholPermit) -> Restaurant:
        """Create a Restaurant object from alcohol permit data"""
        return Restaurant(
            business_name=record.dba_name or "Unknown",
            street_address=record.premise_address,
            city=record.premise_city,
            zip_code=self.zip_cleaner.standardize(record.premise_zip),
            mailing_address=record.mail_address,
            has_alcohol_license=True,
            alcohol_license_number=record.file_number,
            alcohol_license_status=record.license_status,
            data_sources=[
                DataSourceRecord(
                    source=DataSource.ALCOHOL_PERMIT,
                    record_id=record.file_number or "unknown",
                    confidence=1.0,
                    matched_on=["primary_source"]
                )
            ],
            source_count=1
        )
    
    def _create_restaurant_from_building(self, record: BuildingPermit) -> Restaurant:
        """Create a Restaurant object from building permit data"""
        restaurant_type = self._determine_restaurant_type(record.use_description)
        
        return Restaurant(
            business_name="Unknown",
            street_address=record.primary_address,
            city="Los Angeles",  # Default for building permits
            zip_code=self.zip_cleaner.standardize(record.zip_code),
            latitude=record.latitude,
            longitude=record.longitude,
            restaurant_type=restaurant_type,
            building_permit_number=record.permit_number,
            building_permit_status=record.status,
            permit_issue_date=record.issue_date,
            construction_valuation=record.valuation,
            work_description=record.work_description,
            data_sources=[
                DataSourceRecord(
                    source=DataSource.BUILDING_PERMIT,
                    record_id=record.permit_number,
                    confidence=1.0,
                    matched_on=["primary_source"]
                )
            ],
            source_count=1
        )
    
    def _find_alcohol_match(self, biz_record: BusinessRegistry, 
                           alcohol_permits: List[AlcoholPermit]) -> Optional[Tuple[AlcoholPermit, float, List[str]]]:
        """Find matching alcohol permit for a business record"""
        best_match = None
        best_score = 0.0
        best_fields = []
        
        std_address = self.address_cleaner.standardize(biz_record.street_address)
        std_zip = self.zip_cleaner.standardize(biz_record.zip_code)
        
        for alcohol in alcohol_permits:
            matched_fields = []
            score = 0.0
            
            # Check ZIP code first (fast filter)
            alcohol_zip = self.zip_cleaner.standardize(alcohol.premise_zip)
            if alcohol_zip != std_zip:
                continue
            
            # Address matching
            alcohol_address = self.address_cleaner.standardize(alcohol.premise_address)
            addr_similarity = self.address_cleaner.similarity(std_address, alcohol_address)
            
            if addr_similarity >= self.address_threshold:
                score += addr_similarity * 0.6
                matched_fields.append("address")
            
            # Name matching (if DBA name exists)
            if alcohol.dba_name:
                name_similarity = max(
                    self.name_cleaner.similarity(biz_record.business_name, alcohol.dba_name),
                    self.name_cleaner.similarity(biz_record.dba_name or "", alcohol.dba_name)
                )
                
                if name_similarity >= self.name_threshold:
                    score += name_similarity * 0.4
                    matched_fields.append("business_name")
            
            # Update best match
            if score > best_score and len(matched_fields) > 0:
                best_score = score
                best_match = alcohol
                best_fields = matched_fields
        
        if best_match and best_score >= 60:  # Minimum combined score
            return (best_match, best_score, best_fields)
        
        return None
    
    def _find_building_match(self, biz_record: BusinessRegistry,
                            building_permits: List[BuildingPermit]) -> Optional[Tuple[BuildingPermit, float, List[str]]]:
        """Find matching building permit for a business record"""
        best_match = None
        best_score = 0.0
        best_fields = []
        
        std_address = self.address_cleaner.standardize(biz_record.street_address)
        std_zip = self.zip_cleaner.standardize(biz_record.zip_code)
        
        for building in building_permits:
            matched_fields = []
            score = 0.0
            
            # Check ZIP code first
            building_zip = self.zip_cleaner.standardize(building.zip_code)
            if building_zip != std_zip:
                continue
            
            # Address matching
            building_address = self.address_cleaner.standardize(building.primary_address)
            addr_similarity = self.address_cleaner.similarity(std_address, building_address)
            
            if addr_similarity >= self.address_threshold:
                score += addr_similarity * 0.7
                matched_fields.append("address")
            
            # Coordinate matching (if available)
            if (biz_record.latitude and biz_record.longitude and 
                building.latitude and building.longitude):
                
                if self.coord_cleaner.are_nearby(
                    biz_record.latitude, biz_record.longitude,
                    building.latitude, building.longitude,
                    self.coordinate_threshold_meters
                ):
                    score += 30
                    matched_fields.append("coordinates")
            
            # Update best match
            if score > best_score and len(matched_fields) > 0:
                best_score = score
                best_match = building
                best_fields = matched_fields
        
        if best_match and best_score >= 60:
            return (best_match, best_score, best_fields)
        
        return None
    
    def _find_health_match(self, biz_record: BusinessRegistry,
                          health_inspections: List[HealthInspection]) -> Optional[Tuple[HealthInspection, float, List[str]]]:
        """Find matching health inspection for a business record"""
        # Similar logic to other matchers
        # Simplified for now as health inspection data structure needs verification
        return None
    
    def _find_building_match_by_address(self, address: str, zip_code: str,
                                       building_permits: List[BuildingPermit]) -> Optional[BuildingPermit]:
        """Find building permit by address and ZIP"""
        std_address = self.address_cleaner.standardize(address)
        std_zip = self.zip_cleaner.standardize(zip_code)
        
        for building in building_permits:
            building_zip = self.zip_cleaner.standardize(building.zip_code)
            if building_zip != std_zip:
                continue
            
            building_address = self.address_cleaner.standardize(building.primary_address)
            addr_similarity = self.address_cleaner.similarity(std_address, building_address)
            
            if addr_similarity >= self.address_threshold:
                return building
        
        return None
    
    def _merge_matches(self, restaurant: Restaurant, matches: Dict) -> Restaurant:
        """Merge data from matched sources into restaurant object"""
        # Merge alcohol permit data
        if matches['alcohol']:
            alcohol, score, fields = matches['alcohol']
            restaurant = self._merge_alcohol_data(restaurant, alcohol)
            restaurant.data_sources.append(
                DataSourceRecord(
                    source=DataSource.ALCOHOL_PERMIT,
                    record_id=alcohol.file_number or "unknown",
                    confidence=score / 100,
                    matched_on=fields
                )
            )
        
        # Merge building permit data
        if matches['building']:
            building, score, fields = matches['building']
            restaurant = self._merge_building_data(restaurant, building)
            restaurant.data_sources.append(
                DataSourceRecord(
                    source=DataSource.BUILDING_PERMIT,
                    record_id=building.permit_number,
                    confidence=score / 100,
                    matched_on=fields
                )
            )
        
        # Merge health inspection data
        if matches['health']:
            health, score, fields = matches['health']
            restaurant.last_inspection_date = health.inspection_date
            restaurant.data_sources.append(
                DataSourceRecord(
                    source=DataSource.HEALTH_INSPECTION,
                    record_id=health.facility_id or "unknown",
                    confidence=score / 100,
                    matched_on=fields
                )
            )
        
        restaurant.source_count = len(restaurant.data_sources)
        return restaurant
    
    def _merge_alcohol_data(self, restaurant: Restaurant, alcohol: AlcoholPermit) -> Restaurant:
        """Merge alcohol permit data into restaurant"""
        restaurant.has_alcohol_license = True
        restaurant.alcohol_license_number = alcohol.file_number
        restaurant.alcohol_license_status = alcohol.license_status
        
        if not restaurant.mailing_address:
            restaurant.mailing_address = alcohol.mail_address
        
        return restaurant
    
    def _merge_building_data(self, restaurant: Restaurant, building: BuildingPermit) -> Restaurant:
        """Merge building permit data into restaurant"""
        restaurant.building_permit_number = building.permit_number
        restaurant.building_permit_status = building.status
        restaurant.permit_issue_date = building.issue_date
        restaurant.construction_valuation = building.valuation
        restaurant.work_description = building.work_description
        
        # Use building permit coordinates if restaurant doesn't have them
        if not restaurant.latitude and building.latitude:
            restaurant.latitude = building.latitude
        if not restaurant.longitude and building.longitude:
            restaurant.longitude = building.longitude
        
        return restaurant
    
    def _determine_restaurant_type(self, description: Optional[str]) -> RestaurantType:
        """Determine restaurant type from description"""
        if not description:
            return RestaurantType.UNKNOWN
        
        desc_upper = description.upper()
        
        if 'FULL-SERVICE' in desc_upper or 'FULL SERVICE' in desc_upper:
            return RestaurantType.FULL_SERVICE
        elif 'LIMITED-SERVICE' in desc_upper or 'LIMITED SERVICE' in desc_upper or 'TAKE OUT' in desc_upper:
            return RestaurantType.LIMITED_SERVICE
        elif 'BAR' in desc_upper or 'LOUNGE' in desc_upper:
            return RestaurantType.BAR
        elif 'CAFE' in desc_upper or 'COFFEE' in desc_upper:
            return RestaurantType.CAFE
        elif 'BAKERY' in desc_upper:
            return RestaurantType.BAKERY
        else:
            return RestaurantType.UNKNOWN
    
    def _find_unmatched_alcohol(self, alcohol_permits: List[AlcoholPermit], 
                               restaurants: List[Restaurant]) -> List[AlcoholPermit]:
        """Find alcohol permits not matched to any restaurant"""
        matched_ids = {ds.record_id for r in restaurants for ds in r.data_sources 
                      if ds.source == DataSource.ALCOHOL_PERMIT}
        
        return [a for a in alcohol_permits 
                if a.file_number and a.file_number not in matched_ids]
    
    def _find_unmatched_building(self, building_permits: List[BuildingPermit],
                                restaurants: List[Restaurant]) -> List[BuildingPermit]:
        """Find building permits not matched to any restaurant"""
        matched_ids = {ds.record_id for r in restaurants for ds in r.data_sources 
                      if ds.source == DataSource.BUILDING_PERMIT}
        
        return [b for b in building_permits 
                if b.permit_number not in matched_ids]
