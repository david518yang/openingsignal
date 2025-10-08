"""
Restaurant Finder ETL Pipeline

A comprehensive data integration system that:
1. Loads data from multiple CSV sources
2. Cleans and standardizes addresses, names, and other fields
3. Matches and corroborates records across sources
4. Creates unified restaurant objects with confidence scoring
5. Uploads to Supabase PostgreSQL database

Usage:
    python pipeline.py --test              # Test with 100 records
    python pipeline.py --data-path ..      # Full run
    python pipeline.py --clear             # Clear and reload
"""

__version__ = "1.0.0"
__author__ = "Restaurant Finder Team"

from .models import Restaurant, DataSource, RestaurantType, LicenseStatus
from .data_loaders import DataLoaderFactory
from .data_matcher import DataMatcher
from .supabase_client import SupabaseManager
from .pipeline import ETLPipeline

__all__ = [
    "Restaurant",
    "DataSource",
    "RestaurantType", 
    "LicenseStatus",
    "DataLoaderFactory",
    "DataMatcher",
    "SupabaseManager",
    "ETLPipeline",
]
