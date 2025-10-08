"""
Data cleaning and standardization utilities
"""
import re
from typing import Optional, Tuple
from rapidfuzz import fuzz
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class AddressCleaner:
    """Standardize address formats for matching"""
    
    # Common abbreviations to expand
    STREET_ABBREV = {
        'ST': 'STREET',
        'AVE': 'AVENUE',
        'BLVD': 'BOULEVARD',
        'RD': 'ROAD',
        'DR': 'DRIVE',
        'LN': 'LANE',
        'CT': 'COURT',
        'PL': 'PLACE',
        'SQ': 'SQUARE',
        'TER': 'TERRACE',
        'PKY': 'PARKWAY',
        'HWY': 'HIGHWAY',
        'FWY': 'FREEWAY',
        'CIR': 'CIRCLE',
        'WAY': 'WAY',
        'PKWY': 'PARKWAY'
    }
    
    DIRECTIONAL_ABBREV = {
        'N': 'NORTH',
        'S': 'SOUTH',
        'E': 'EAST',
        'W': 'WEST',
        'NE': 'NORTHEAST',
        'NW': 'NORTHWEST',
        'SE': 'SOUTHEAST',
        'SW': 'SOUTHWEST'
    }
    
    @classmethod
    def standardize(cls, address: str) -> str:
        """
        Standardize address format for consistent matching
        
        Examples:
            "123 N Main St" -> "123 NORTH MAIN STREET"
            "456 W. Sunset BLVD, Apt 2" -> "456 WEST SUNSET BOULEVARD"
        """
        if not address:
            return ""
        
        # Convert to uppercase
        addr = address.upper().strip()
        
        # Remove punctuation except hyphens in street numbers
        addr = re.sub(r'[,\.]', ' ', addr)
        
        # Remove unit/suite/apartment designations
        addr = re.sub(r'\s+(APT|APARTMENT|UNIT|STE|SUITE|#|FLOOR|FL|BLDG|BUILDING).*$', '', addr, flags=re.IGNORECASE)
        
        # Normalize whitespace
        addr = ' '.join(addr.split())
        
        # Expand directional abbreviations
        words = addr.split()
        expanded_words = []
        for i, word in enumerate(words):
            # Check if it's a directional (usually at position 1 or end-1)
            if word in cls.DIRECTIONAL_ABBREV:
                expanded_words.append(cls.DIRECTIONAL_ABBREV[word])
            # Check if it's a street type (usually at the end or near end)
            elif word in cls.STREET_ABBREV:
                expanded_words.append(cls.STREET_ABBREV[word])
            else:
                expanded_words.append(word)
        
        return ' '.join(expanded_words)
    
    @classmethod
    def extract_street_number(cls, address: str) -> Optional[str]:
        """Extract the street number from an address"""
        if not address:
            return None
        
        # Match street number at the beginning
        match = re.match(r'^(\d+[A-Z]?(-\d+)?)', address.upper().strip())
        if match:
            return match.group(1)
        return None
    
    @classmethod
    def similarity(cls, addr1: str, addr2: str) -> float:
        """
        Calculate similarity score between two addresses (0-100)
        Uses multiple fuzzy matching strategies
        """
        if not addr1 or not addr2:
            return 0.0
        
        # Standardize both addresses
        std_addr1 = cls.standardize(addr1)
        std_addr2 = cls.standardize(addr2)
        
        # Exact match after standardization
        if std_addr1 == std_addr2:
            return 100.0
        
        # Check if street numbers match
        num1 = cls.extract_street_number(std_addr1)
        num2 = cls.extract_street_number(std_addr2)
        
        if num1 and num2 and num1 != num2:
            # Different street numbers = low similarity
            return max(fuzz.ratio(std_addr1, std_addr2) * 0.5, 20.0)
        
        # Use multiple fuzzy matching strategies
        ratio = fuzz.ratio(std_addr1, std_addr2)
        partial_ratio = fuzz.partial_ratio(std_addr1, std_addr2)
        token_sort = fuzz.token_sort_ratio(std_addr1, std_addr2)
        
        # Weighted average favoring token sort (handles word order differences)
        score = (ratio * 0.3 + partial_ratio * 0.2 + token_sort * 0.5)
        
        return round(score, 2)


class BusinessNameCleaner:
    """Standardize business names for matching"""
    
    # Common business suffixes to remove for matching
    BUSINESS_SUFFIXES = [
        'LLC', 'INC', 'CORP', 'CO', 'LTD', 'LP', 'INCORPORATED',
        'CORPORATION', 'COMPANY', 'LIMITED', 'PARTNERSHIP'
    ]
    
    # Common restaurant words
    RESTAURANT_WORDS = [
        'RESTAURANT', 'CAFE', 'COFFEE', 'BISTRO', 'GRILL', 'BAR',
        'EATERY', 'KITCHEN', 'DINER', 'PIZZERIA', 'BAKERY'
    ]
    
    @classmethod
    def standardize(cls, name: str) -> str:
        """
        Standardize business name for matching
        
        Examples:
            "Joe's Pizza, Inc." -> "JOES PIZZA"
            "The Coffee House LLC" -> "COFFEE HOUSE"
        """
        if not name:
            return ""
        
        # Convert to uppercase
        name = name.upper().strip()
        
        # Remove common prefixes
        name = re.sub(r'^(THE|A|AN)\s+', '', name)
        
        # Remove punctuation
        name = re.sub(r'[^\w\s]', ' ', name)
        
        # Remove business suffixes
        for suffix in cls.BUSINESS_SUFFIXES:
            name = re.sub(rf'\b{suffix}\b', '', name)
        
        # Normalize whitespace
        name = ' '.join(name.split())
        
        return name
    
    @classmethod
    def similarity(cls, name1: str, name2: str) -> float:
        """
        Calculate similarity score between two business names (0-100)
        """
        if not name1 or not name2:
            return 0.0
        
        # Standardize both names
        std_name1 = cls.standardize(name1)
        std_name2 = cls.standardize(name2)
        
        # Exact match after standardization
        if std_name1 == std_name2:
            return 100.0
        
        # If one is empty after standardization
        if not std_name1 or not std_name2:
            return 0.0
        
        # Use multiple fuzzy matching strategies
        ratio = fuzz.ratio(std_name1, std_name2)
        partial_ratio = fuzz.partial_ratio(std_name1, std_name2)
        token_sort = fuzz.token_sort_ratio(std_name1, std_name2)
        token_set = fuzz.token_set_ratio(std_name1, std_name2)
        
        # Weighted average
        score = (ratio * 0.25 + partial_ratio * 0.25 + 
                token_sort * 0.25 + token_set * 0.25)
        
        return round(score, 2)


class ZipCodeCleaner:
    """Standardize ZIP codes"""
    
    @staticmethod
    def standardize(zip_code: str) -> str:
        """
        Standardize ZIP code format
        
        Examples:
            "90210-1234" -> "90210"
            "90210" -> "90210"
        """
        if not zip_code:
            return ""
        
        # Extract first 5 digits
        match = re.match(r'(\d{5})', str(zip_code).strip())
        if match:
            return match.group(1)
        
        return str(zip_code).strip()
    
    @staticmethod
    def is_valid(zip_code: str) -> bool:
        """Check if ZIP code is valid format"""
        if not zip_code:
            return False
        return bool(re.match(r'^\d{5}(-\d{4})?$', str(zip_code).strip()))


class CoordinateCleaner:
    """Utilities for working with geographic coordinates"""
    
    @staticmethod
    def is_valid(lat: float, lon: float) -> bool:
        """Check if coordinates are valid"""
        if lat is None or lon is None:
            return False
        
        try:
            lat = float(lat)
            lon = float(lon)
            return -90 <= lat <= 90 and -180 <= lon <= 180
        except (ValueError, TypeError):
            return False
    
    @staticmethod
    def distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """
        Calculate distance between two coordinates in meters using Haversine formula
        """
        from math import radians, sin, cos, sqrt, atan2
        
        if not CoordinateCleaner.is_valid(lat1, lon1) or not CoordinateCleaner.is_valid(lat2, lon2):
            return float('inf')
        
        # Earth radius in meters
        R = 6371000
        
        # Convert to radians
        lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
        
        # Haversine formula
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
        c = 2 * atan2(sqrt(a), sqrt(1-a))
        
        return R * c
    
    @staticmethod
    def are_nearby(lat1: float, lon1: float, lat2: float, lon2: float, 
                   threshold_meters: float = 100) -> bool:
        """
        Check if two coordinates are within threshold distance
        Default: 100 meters (same building or very close)
        """
        distance = CoordinateCleaner.distance_meters(lat1, lon1, lat2, lon2)
        return distance <= threshold_meters


class DataCleaner:
    """Main data cleaning orchestrator"""
    
    def __init__(self):
        self.address_cleaner = AddressCleaner()
        self.name_cleaner = BusinessNameCleaner()
        self.zip_cleaner = ZipCodeCleaner()
        self.coord_cleaner = CoordinateCleaner()
    
    def clean_record(self, record: dict) -> dict:
        """Clean a single record dictionary"""
        cleaned = record.copy()
        
        # Clean address fields
        if 'address' in cleaned:
            cleaned['address_standardized'] = self.address_cleaner.standardize(cleaned['address'])
        
        # Clean business name
        if 'business_name' in cleaned:
            cleaned['name_standardized'] = self.name_cleaner.standardize(cleaned['business_name'])
        
        # Clean ZIP code
        if 'zip_code' in cleaned:
            cleaned['zip_standardized'] = self.zip_cleaner.standardize(cleaned['zip_code'])
        
        return cleaned
