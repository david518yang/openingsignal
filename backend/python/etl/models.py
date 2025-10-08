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
        Calculate confidence score based on:
        - Number of data sources (40 points max, 10 per source)
        - Has coordinates (20 points)
        - Has alcohol license (15 points)
        - Has building permit (15 points)
        - Recent data (10 points - within last 2 years)
        """
        score = 0.0
        
        # Multiple sources increase confidence
        score += min(self.source_count * 10, 40)
        
        # Coordinates verified
        if self.latitude and self.longitude:
            score += 20
        
        # Has alcohol license
        if self.has_alcohol_license:
            score += 15
        
        # Has building permit
        if self.building_permit_number:
            score += 15
        
        # Recent data
        if self.location_start_date:
            years_ago = (datetime.now() - self.location_start_date).days / 365.25
            if years_ago <= 2:
                score += 10
        
        return min(score, 100.0)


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
