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
        Calculate confidence score for restaurant opening likelihood optimized for POS sales.
        
        Scoring Components:
        1. Timeline Confidence (40 points max) - Nonlinear scoring based on proximity to opening date
        2. Data Quality (25 points max) - Multiple corroborated sources
        3. Business Signals (20 points max) - Permits, licenses, construction activity
        4. Location Verification (15 points max) - Verified coordinates and address
        
        Returns: Confidence score 0-100 representing likelihood of restaurant opening soon
        """
        import math
        from datetime import datetime
        
        score = 0.0
        
        # 1. Timeline Confidence (40 points max) - More forgiving scoring
        if self.location_start_date:
            try:
                now = datetime.now(self.location_start_date.tzinfo) if self.location_start_date.tzinfo else datetime.now()
                days_diff = (self.location_start_date - now).days
                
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
        if self.source_count >= 4:
            data_quality_score = 25  # Excellent corroboration
        elif self.source_count == 3:
            data_quality_score = 20  # Good corroboration
        elif self.source_count == 2:
            data_quality_score = 15  # Moderate corroboration
        elif self.source_count == 1:
            data_quality_score = 8   # Single source
        else:
            data_quality_score = 0   # No sources
        
        score += data_quality_score
        
        # 3. Business Signals (20 points max) - Permits, licenses, construction
        business_signals = 0
        
        # Alcohol license (8 points) - Strong indicator of restaurant intent
        if self.has_alcohol_license:
            business_signals += 8
        
        # Building permit (7 points) - Construction activity
        if self.building_permit_number:
            business_signals += 7
            
            # Additional points for high-value construction
            if self.construction_valuation and self.construction_valuation > 100000:  # $100k+ construction
                business_signals += 3
            elif self.construction_valuation and self.construction_valuation > 50000:   # $50k+ construction
                business_signals += 2
            elif self.construction_valuation and self.construction_valuation > 10000:  # $10k+ construction
                business_signals += 1
        
        # Recent permit activity (5 points) - Active development
        if self.permit_issue_date:
            try:
                days_since_permit = (datetime.now(self.permit_issue_date.tzinfo) - self.permit_issue_date).days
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
        if self.latitude and self.longitude:
            location_score += 10
        
        # Complete address information (5 points)
        address_fields = [self.street_address, self.city, self.zip_code]
        complete_address_fields = sum(1 for field in address_fields if field)
        location_score += (complete_address_fields / len(address_fields)) * 5
        
        score += location_score
        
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
