"""
Pydantic models for restaurant data validation and schema definition
"""
from datetime import datetime
from typing import Optional, List
from enum import Enum
from pydantic import BaseModel, Field, field_validator, ConfigDict


class DataSource(str, Enum):
    """Enum for data source types"""
    ALCOHOL_PERMIT = "alcohol_permit"
    BUILDING_PERMIT = "building_permit"
    HEALTH_INSPECTION = "health_inspection"
    BUSINESS_REGISTRY = "business_registry"


class LicenseStatus(str, Enum):
    """Alcohol license status"""
    PENDING = "pending"
    ISSUED = "issued"
    ACTIVE = "active"
    EXPIRED = "expired"
    UNKNOWN = "unknown"


class RestaurantType(str, Enum):
    """Restaurant concept types"""
    FULL_SERVICE = "full_service"
    LIMITED_SERVICE = "limited_service"
    TAKEOUT = "takeout"
    BAR = "bar"
    CAFE = "cafe"
    BAKERY = "bakery"
    UNKNOWN = "unknown"


class AlcoholPermit(BaseModel):
    """Model for alcohol permit data"""
    license_type: Optional[str] = None
    file_number: Optional[str] = None
    license_status: Optional[LicenseStatus] = LicenseStatus.UNKNOWN
    orig_issue_date: Optional[datetime] = None
    premise_address: str
    premise_city: str
    premise_zip: str
    dba_name: Optional[str] = None
    mail_address: Optional[str] = None
    county: Optional[str] = None
    
    model_config = ConfigDict(use_enum_values=True)


class BuildingPermit(BaseModel):
    """Model for building permit data"""
    permit_number: str
    primary_address: str
    zip_code: str
    permit_type: Optional[str] = None
    permit_sub_type: Optional[str] = None
    use_description: Optional[str] = None
    submitted_date: Optional[datetime] = None
    issue_date: Optional[datetime] = None
    status: Optional[str] = None
    valuation: Optional[float] = None
    work_description: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    
    model_config = ConfigDict(use_enum_values=True)


class HealthInspection(BaseModel):
    """Model for health inspection data"""
    facility_name: str
    address: str
    city: str
    inspection_date: Optional[datetime] = None
    grade: Optional[str] = None
    facility_id: Optional[str] = None
    
    model_config = ConfigDict(use_enum_values=True)


class BusinessRegistry(BaseModel):
    """Model for business registry data"""
    location_account: str
    business_name: str
    dba_name: Optional[str] = None
    street_address: str
    city: str
    zip_code: str
    naics_code: Optional[str] = None
    naics_description: Optional[str] = None
    council_district: Optional[int] = None
    location_start_date: Optional[datetime] = None
    location_end_date: Optional[datetime] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    
    model_config = ConfigDict(use_enum_values=True)


class DataSourceRecord(BaseModel):
    """Track which data sources contributed to a restaurant record"""
    source: DataSource
    record_id: str
    confidence: float = Field(ge=0.0, le=1.0)
    matched_on: List[str] = []  # Fields that matched (e.g., ["address", "name"])
    
    model_config = ConfigDict(use_enum_values=True)


class Restaurant(BaseModel):
    """
    Unified restaurant model with corroborated data from multiple sources
    """
    # Primary identifiers
    id: Optional[str] = None  # Will be generated or from Supabase
    
    # Core information
    business_name: str
    dba_name: Optional[str] = None
    restaurant_type: RestaurantType = RestaurantType.UNKNOWN
    
    # Location
    street_address: str
    city: str
    zip_code: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    
    # Contact & administrative
    mailing_address: Optional[str] = None
    location_account: Optional[str] = None
    
    # Permits & licenses
    has_alcohol_license: bool = False
    alcohol_license_number: Optional[str] = None
    alcohol_license_status: Optional[LicenseStatus] = None
    building_permit_number: Optional[str] = None
    building_permit_status: Optional[str] = None
    
    # Dates
    location_start_date: Optional[datetime] = None
    location_end_date: Optional[datetime] = None
    permit_issue_date: Optional[datetime] = None
    last_inspection_date: Optional[datetime] = None
    
    # Construction details
    construction_valuation: Optional[float] = None
    work_description: Optional[str] = None
    
    # Classification
    naics_code: Optional[str] = None
    naics_description: Optional[str] = None
    council_district: Optional[int] = None
    
    # Data quality metrics
    confidence_score: float = Field(ge=0.0, le=100.0, default=0.0)
    data_sources: List[DataSourceRecord] = []
    source_count: int = 0
    
    # Metadata
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    
    model_config = ConfigDict(use_enum_values=True)
    
    @field_validator('source_count', mode='before')
    @classmethod
    def calculate_source_count(cls, v, info):
        """Auto-calculate source count from data_sources"""
        if 'data_sources' in info.data:
            return len(info.data['data_sources'])
        return v
    
    def calculate_confidence_score(self) -> float:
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
        core_fields = [self.business_name, self.street_address, self.city, self.zip_code]
        core_complete = sum(1 for field in core_fields if field) / len(core_fields)
        completeness_score += core_complete * 8  # 0-8 points
        
        # Enhanced info fields (better quality)
        enhanced_fields = [self.dba_name, self.mailing_address, self.location_account]
        enhanced_complete = sum(1 for field in enhanced_fields if field) / len(enhanced_fields)
        completeness_score += enhanced_complete * 6  # 0-6 points
        
        # Data source corroboration (0-16 points) - Multiple sources significantly boost confidence
        source_multiplier = min(self.source_count * 4, 16)
        completeness_score += source_multiplier
        
        score += min(completeness_score, 30)
        
        # 2. BUSINESS LEGITIMACY (25 points max) - Permits and official registration
        legitimacy_score = 0.0
        
        # Valid business registration (8 points) - All in database have this
        if self.location_account:
            legitimacy_score += 8
        
        # Alcohol license - strongest indicator of food service intent (10 points)
        if self.has_alcohol_license:
            legitimacy_score += 10
            # Status matters
            if self.alcohol_license_status == "active":
                legitimacy_score += 3  # +3 for active status
            elif self.alcohol_license_status == "issued":
                legitimacy_score += 2
        
        # Building/construction permit - shows active development (7 points)
        if self.building_permit_number:
            legitimacy_score += 7
            # Construction value indicates scale/seriousness
            if self.construction_valuation:
                if self.construction_valuation > 500000:
                    legitimacy_score += 2  # Major renovation/new build
                elif self.construction_valuation > 100000:
                    legitimacy_score += 1.5
                elif self.construction_valuation > 50000:
                    legitimacy_score += 1
        
        # NAICS code validation (food service) - 2 bonus points for valid classification
        if self.naics_code and self.naics_description:
            # Check if it's food-related
            food_keywords = ['food', 'restaurant', 'cafe', 'bakery', 'bar', 'beverage']
            if any(keyword in (self.naics_description or '').lower() for keyword in food_keywords):
                legitimacy_score += 2
        
        score += min(legitimacy_score, 25)
        
        # 3. TIMELINE & ACTIVITY (25 points max) - Recent activity boosts confidence
        timeline_score = 0.0
        
        # Location start date scoring (0-15 points) - More generous distribution
        if self.location_start_date:
            try:
                now = datetime.now(self.location_start_date.tzinfo) if self.location_start_date.tzinfo else datetime.now()
                days_diff = (self.location_start_date - now).days
                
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
        if self.permit_issue_date:
            try:
                days_since_permit = (datetime.now(self.permit_issue_date.tzinfo) - self.permit_issue_date).days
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
        if self.last_inspection_date:
            try:
                days_since_inspection = (datetime.now(self.last_inspection_date.tzinfo) - self.last_inspection_date).days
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
        if self.latitude and self.longitude:
            location_score += 12
            # Bonus for coordinates matching LA metro area (33.5 to 34.5 latitude)
            if 33.5 <= self.latitude <= 34.5 and -118.8 <= self.longitude <= -117.5:
                location_score += 3  # Valid LA location
        else:
            location_score += 2  # Even without coords, address exists
        
        # Complete address information (8 points)
        address_fields = [self.street_address, self.city, self.zip_code]
        complete_address_fields = sum(1 for field in address_fields if field)
        location_score += (complete_address_fields / len(address_fields)) * 8
        
        score += min(location_score, 20)
        
        # BONUS: Consistency checks (up to 5 points)
        # High-confidence restaurants show consistency across data
        bonus = 0
        
        # Mailing address exists and is different from location (suggests established business)
        if self.mailing_address and self.mailing_address != self.street_address:
            bonus += 2
        
        # Has multiple data sources (already counted above but bonus for synergy)
        if self.source_count >= 3:
            bonus += 1
        
        # Has both permit and license (shows serious food operation)
        if self.has_alcohol_license and self.building_permit_number:
            bonus += 1
        
        # Has recognized restaurant type classification
        if self.restaurant_type not in ["unknown"]:
            bonus += 1
        
        score += bonus
        
        final_score = min(score, 100.0)
        return max(0.0, final_score)


class RestaurantMatch(BaseModel):
    """
    Represents a potential match between restaurant records
    """
    restaurant: Restaurant
    match_score: float = Field(ge=0.0, le=100.0)
    matched_fields: List[str] = []
    address_similarity: float = 0.0
    name_similarity: float = 0.0
    coordinate_distance_meters: Optional[float] = None
    
    model_config = ConfigDict(use_enum_values=True)
