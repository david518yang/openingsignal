"""
Data loaders for each CSV source
Handles reading and initial parsing of data files
"""
import pandas as pd
from datetime import datetime
from typing import List, Optional
from pathlib import Path
import logging

from models import (
    AlcoholPermit,
    BuildingPermit,
    HealthInspection,
    BusinessRegistry
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class DataLoader:
    """Base class for data loaders"""
    
    def __init__(self, base_path: Path):
        self.base_path = base_path
    
    @staticmethod
    def parse_date(date_str: str, formats: List[str] = None) -> Optional[datetime]:
        """Parse date string with multiple format attempts"""
        if pd.isna(date_str) or not date_str or str(date_str).strip() == '':
            return None
        
        if formats is None:
            formats = [
                '%Y-%m-%d',
                '%m/%d/%Y',
                '%m-%d-%Y',
                '%Y/%m/%d',
                '%m/%d/%y',
                '%Y-%m-%d %H:%M:%S',
            ]
        
        for fmt in formats:
            try:
                return datetime.strptime(str(date_str).strip(), fmt)
            except (ValueError, AttributeError):
                continue
        
        logger.warning(f"Could not parse date: {date_str}")
        return None
    
    @staticmethod
    def clean_string(value: str) -> Optional[str]:
        """Clean and standardize string values"""
        if pd.isna(value) or not value:
            return None
        return str(value).strip()


class AlcoholPermitLoader(DataLoader):
    """Loader for alcohol permit data"""
    
    def load(self) -> List[AlcoholPermit]:
        """Load alcohol permits from CSV"""
        csv_path = self.base_path / "permits/alcohol/filtered_recent_restaurant_licenses_LA.csv"
        
        logger.info(f"Loading alcohol permits from {csv_path}")
        
        try:
            df = pd.read_csv(csv_path)
            logger.info(f"Loaded {len(df)} alcohol permit records")
            
            permits = []
            for _, row in df.iterrows():
                try:
                    # Determine license status
                    status_raw = self.clean_string(row.get('Type Status', ''))
                    if status_raw:
                        status_map = {
                            'PEND': 'pending',
                            'ISSUED': 'issued',
                            'ACTIVE': 'active',
                            'EXPIRED': 'expired'
                        }
                        license_status = status_map.get(status_raw.upper(), 'unknown')
                    else:
                        license_status = 'unknown'
                    
                    permit = AlcoholPermit(
                        license_type=self.clean_string(row.get('License Type')),
                        file_number=self.clean_string(row.get('File Number')),
                        license_status=license_status,
                        orig_issue_date=self.parse_date(row.get('Type Orig Iss Date')),
                        premise_address=self.clean_string(row.get('Prem Addr 1', '')) or '',
                        premise_city=self.clean_string(row.get('Prem City', '')) or '',
                        premise_zip=self.clean_string(row.get('Prem Zip', '')) or '',
                        dba_name=self.clean_string(row.get('DBA Name')),
                        mail_address=self.clean_string(row.get('Mail Addr 1')),
                        county=self.clean_string(row.get('Prem County'))
                    )
                    permits.append(permit)
                except Exception as e:
                    logger.warning(f"Error parsing alcohol permit row: {e}")
                    continue
            
            logger.info(f"Successfully parsed {len(permits)} alcohol permits")
            return permits
            
        except Exception as e:
            logger.error(f"Error loading alcohol permits: {e}")
            return []


class BuildingPermitLoader(DataLoader):
    """Loader for building permit data"""
    
    def load(self) -> List[BuildingPermit]:
        """Load building permits from CSV"""
        csv_path = self.base_path / "permits/building/filtered_new_restaurant_permits.csv"
        
        logger.info(f"Loading building permits from {csv_path}")
        
        try:
            df = pd.read_csv(csv_path)
            logger.info(f"Loaded {len(df)} building permit records")
            
            permits = []
            for _, row in df.iterrows():
                try:
                    permit = BuildingPermit(
                        permit_number=self.clean_string(row.get('PERMIT_NBR', '')) or '',
                        primary_address=self.clean_string(row.get('PRIMARY_ADDRESS', '')) or '',
                        zip_code=self.clean_string(row.get('ZIP_CODE', '')) or '',
                        permit_type=self.clean_string(row.get('PERMIT_TYPE')),
                        permit_sub_type=self.clean_string(row.get('PERMIT_SUB_TYPE')),
                        use_description=self.clean_string(row.get('USE_DESC')),
                        submitted_date=self.parse_date(row.get('SUBMITTED_DATE')),
                        issue_date=self.parse_date(row.get('ISSUE_DATE')),
                        status=self.clean_string(row.get('STATUS_DESC')),
                        valuation=pd.to_numeric(row.get('VALUATION'), errors='coerce'),
                        work_description=self.clean_string(row.get('WORK_DESC')),
                        latitude=pd.to_numeric(row.get('LAT'), errors='coerce'),
                        longitude=pd.to_numeric(row.get('LON'), errors='coerce')
                    )
                    permits.append(permit)
                except Exception as e:
                    logger.warning(f"Error parsing building permit row: {e}")
                    continue
            
            logger.info(f"Successfully parsed {len(permits)} building permits")
            return permits
            
        except Exception as e:
            logger.error(f"Error loading building permits: {e}")
            return []


class HealthInspectionLoader(DataLoader):
    """Loader for health inspection data"""
    
    def load(self) -> List[HealthInspection]:
        """
        Load health inspections from CSV
        
        Note: Filters to only initial/unique inspections per facility to reduce
        dataset size from ~117k to unique restaurants only
        """
        csv_path = self.base_path / "permits/health/inspections.csv"
        
        logger.info(f"Loading health inspections from {csv_path}")
        
        try:
            # CSV has no header row, define column names based on structure
            column_names = ['facility_name', 'inspection_date', 'grade', 'address', 'city', 'facility_id']
            df = pd.read_csv(csv_path, names=column_names, header=None)
            logger.info(f"Loaded {len(df)} total health inspection records")
            
            # Filter to restaurant-like facilities only (exclude apartments, schools, etc.)
            restaurant_keywords = [
                'RESTAURANT', 'CAFE', 'COFFEE', 'BISTRO', 'GRILL', 'BAR', 'PUB', 
                'EATERY', 'KITCHEN', 'DINER', 'PIZZERIA', 'PIZZA', 'BAKERY', 
                'TAQUERIA', 'SUSHI', 'BURGER', 'FOOD', 'DINING', 'LOUNGE',
                'CANTINA', 'STEAKHOUSE', 'BBQ', 'BARBECUE', 'GOURMET', 'CUISINE'
            ]
            pattern = '|'.join(restaurant_keywords)
            df = df[df['facility_name'].str.contains(pattern, case=False, na=False)]
            logger.info(f"Filtered to {len(df)} restaurant-like facilities")
            
            # Filter to unique facilities (keep only most recent inspection per facility)
            # Note: facility_id (PR number) is unique per inspection, so we deduplicate by name+address
            df['temp_date'] = pd.to_datetime(df['inspection_date'], errors='coerce')
            df = df.sort_values('temp_date', ascending=False)
            df = df.drop_duplicates(subset=['facility_name', 'address'], keep='first')
            df = df.drop('temp_date', axis=1)
            logger.info(f"Filtered to {len(df)} unique restaurant facilities (most recent inspection)")
            
            inspections = []
            for _, row in df.iterrows():
                try:
                    inspection = HealthInspection(
                        facility_name=self.clean_string(row['facility_name']) or '',
                        address=self.clean_string(row['address']) or '',
                        city=self.clean_string(row['city']) or '',
                        inspection_date=self.parse_date(row['inspection_date']),
                        grade=self.clean_string(row['grade']),
                        facility_id=self.clean_string(row['facility_id'])
                    )
                    inspections.append(inspection)
                except Exception as e:
                    logger.warning(f"Error parsing health inspection row: {e}")
                    continue
            
            logger.info(f"Successfully parsed {len(inspections)} unique health inspections")
            return inspections
            
        except Exception as e:
            logger.error(f"Error loading health inspections: {e}")
            return []


class BusinessRegistryLoader(DataLoader):
    """Loader for business registry data"""
    
    def load(self) -> List[BusinessRegistry]:
        """Load business registrations from CSV"""
        csv_path = self.base_path / "restaurants list/Restaurants_sorted_by_recent.csv"
        
        logger.info(f"Loading business registry from {csv_path}")
        
        try:
            df = pd.read_csv(csv_path)
            logger.info(f"Loaded {len(df)} business registry records")
            
            registrations = []
            for _, row in df.iterrows():
                try:
                    # Parse location coordinates if available
                    location_str = self.clean_string(row.get('LOCATION'))
                    lat, lon = None, None
                    if location_str and 'POINT' in location_str:
                        try:
                            # Extract coordinates from "POINT (lon lat)" format
                            coords = location_str.replace('POINT (', '').replace(')', '').split()
                            if len(coords) == 2:
                                lon = float(coords[0])
                                lat = float(coords[1])
                        except:
                            pass
                    
                    registration = BusinessRegistry(
                        location_account=self.clean_string(row.get('LOCATION ACCOUNT #', '')) or '',
                        business_name=self.clean_string(row.get('BUSINESS NAME', '')) or '',
                        dba_name=self.clean_string(row.get('DBA NAME')),
                        street_address=self.clean_string(row.get('STREET ADDRESS', '')) or '',
                        city=self.clean_string(row.get('CITY', '')) or '',
                        zip_code=self.clean_string(row.get('ZIP CODE', '')) or '',
                        naics_code=self.clean_string(row.get('NAICS')),
                        naics_description=self.clean_string(row.get('PRIMARY NAICS DESCRIPTION')),
                        council_district=pd.to_numeric(row.get('COUNCIL DISTRICT'), errors='coerce'),
                        location_start_date=self.parse_date(row.get('LOCATION START DATE')),
                        location_end_date=self.parse_date(row.get('LOCATION END DATE')),
                        latitude=lat,
                        longitude=lon
                    )
                    registrations.append(registration)
                except Exception as e:
                    logger.warning(f"Error parsing business registry row: {e}")
                    continue
            
            logger.info(f"Successfully parsed {len(registrations)} business registrations")
            return registrations
            
        except Exception as e:
            logger.error(f"Error loading business registry: {e}")
            return []


class IncrementalCSVLoader(DataLoader):
    """Loader for incremental restaurant CSV data"""
    
    def load(self, csv_file: str) -> List[BusinessRegistry]:
        """
        Load business registrations from an incremental CSV file
        
        Args:
            csv_file: Path to the CSV file to load
        
        Returns:
            List of BusinessRegistry objects
        """
        csv_path = Path(csv_file)
        
        logger.info(f"Loading business registry from {csv_path}")
        
        try:
            df = pd.read_csv(csv_path)
            logger.info(f"Loaded {len(df)} business registry records")
            
            registrations = []
            for _, row in df.iterrows():
                try:
                    # Parse location coordinates if available
                    location_str = self.clean_string(row.get('LOCATION'))
                    lat, lon = None, None
                    if location_str and 'POINT' in location_str:
                        try:
                            # Extract coordinates from "POINT (lon lat)" format
                            coords = location_str.replace('POINT (', '').replace(')', '').split()
                            if len(coords) == 2:
                                lon = float(coords[0])
                                lat = float(coords[1])
                        except:
                            pass
                    
                    registration = BusinessRegistry(
                        location_account=self.clean_string(row.get('LOCATION ACCOUNT #', '')) or '',
                        business_name=self.clean_string(row.get('BUSINESS NAME', '')) or '',
                        dba_name=self.clean_string(row.get('DBA NAME')),
                        street_address=self.clean_string(row.get('STREET ADDRESS', '')) or '',
                        city=self.clean_string(row.get('CITY', '')) or '',
                        zip_code=self.clean_string(row.get('ZIP CODE', '')) or '',
                        naics_code=self.clean_string(row.get('NAICS')),
                        naics_description=self.clean_string(row.get('PRIMARY NAICS DESCRIPTION')),
                        council_district=pd.to_numeric(row.get('COUNCIL DISTRICT'), errors='coerce'),
                        location_start_date=self.parse_date(row.get('LOCATION START DATE')),
                        location_end_date=self.parse_date(row.get('LOCATION END DATE')),
                        latitude=lat,
                        longitude=lon
                    )
                    registrations.append(registration)
                except Exception as e:
                    logger.warning(f"Error parsing business registry row: {e}")
                    continue
            
            logger.info(f"Successfully parsed {len(registrations)} business registrations")
            return registrations
            
        except Exception as e:
            logger.error(f"Error loading business registry: {e}")
            return []


class DataLoaderFactory:
    """Factory to create and manage all data loaders"""
    
    def __init__(self, base_path: Path):
        self.base_path = base_path
    
    def load_all(self) -> dict:
        """Load data from all sources"""
        logger.info("Loading data from all sources...")
        
        alcohol_loader = AlcoholPermitLoader(self.base_path)
        building_loader = BuildingPermitLoader(self.base_path)
        health_loader = HealthInspectionLoader(self.base_path)
        business_loader = BusinessRegistryLoader(self.base_path)
        
        return {
            'alcohol_permits': alcohol_loader.load(),
            'building_permits': building_loader.load(),
            'health_inspections': health_loader.load(),
            'business_registry': business_loader.load()
        }
