#!/usr/bin/env python3
"""
Main ETL Pipeline
Orchestrates data loading, cleaning, matching, and upload to Supabase
"""
import sys
import argparse
from pathlib import Path
from datetime import datetime
import logging

from data_loaders import DataLoaderFactory, IncrementalCSVLoader
from data_matcher import DataMatcher
from supabase_client import SupabaseManager

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class ETLPipeline:
    """
    Main ETL pipeline orchestrator
    """
    
    def __init__(self, data_path: Path, supabase_url: str = None, supabase_key: str = None):
        """
        Initialize ETL pipeline
        
        Args:
            data_path: Path to directory containing data files
            supabase_url: Supabase project URL
            supabase_key: Supabase API key
        """
        self.data_path = Path(data_path)
        self.supabase = SupabaseManager(supabase_url, supabase_key)
        self.loader_factory = DataLoaderFactory(self.data_path)
        self.matcher = DataMatcher()
        
        self.stats = {
            'start_time': None,
            'end_time': None,
            'duration_seconds': 0,
            'records_loaded': {},
            'restaurants_created': 0,
            'restaurants_inserted': 0,
            'restaurants_updated': 0,
            'restaurants_failed': 0
        }
    
    def run(self, test_mode: bool = False):
        """
        Run the complete ETL pipeline
        
        Args:
            test_mode: If True, only process first 100 records and don't upload
        """
        try:
            self.stats['start_time'] = datetime.now()
            
            logger.info("=" * 60)
            logger.info("RESTAURANT FINDER - ETL PIPELINE")
            logger.info("=" * 60)
            
            # Step 1: Test Supabase connection
            logger.info("\n[1/5] Testing Supabase connection...")
            if not self.supabase.test_connection():
                raise Exception("Supabase connection test failed")
            
            # Step 2: Load data from all sources
            logger.info("\n[2/5] Loading data from all sources...")
            raw_data = self.loader_factory.load_all()
            
            self.stats['records_loaded'] = {
                'alcohol_permits': len(raw_data['alcohol_permits']),
                'building_permits': len(raw_data['building_permits']),
                'health_inspections': len(raw_data['health_inspections']),
                'business_registry': len(raw_data['business_registry'])
            }
            
            total_records = sum(self.stats['records_loaded'].values())
            logger.info(f"Loaded {total_records} total records from all sources")
            for source, count in self.stats['records_loaded'].items():
                logger.info(f"  - {source}: {count}")
            
            # Test mode: limit records
            if test_mode:
                logger.info("\n⚠️  TEST MODE: Limiting to first 100 business records")
                raw_data['business_registry'] = raw_data['business_registry'][:100]
            
            # Step 3: Match and corroborate data
            logger.info("\n[3/5] Matching and corroborating data across sources...")
            restaurants = self.matcher.match_records(
                alcohol_permits=raw_data['alcohol_permits'],
                building_permits=raw_data['building_permits'],
                health_inspections=raw_data['health_inspections'],
                business_registry=raw_data['business_registry']
            )
            
            self.stats['restaurants_created'] = len(restaurants)
            logger.info(f"Created {len(restaurants)} unified restaurant records")
            
            # Show sample of high-confidence restaurants
            high_confidence = [r for r in restaurants if r.confidence_score >= 70]
            logger.info(f"  - High confidence (>=70): {len(high_confidence)}")
            
            if high_confidence:
                logger.info("\n📊 Sample high-confidence restaurants:")
                for i, r in enumerate(high_confidence[:5], 1):
                    logger.info(f"  {i}. {r.business_name}")
                    logger.info(f"     Address: {r.street_address}, {r.city} {r.zip_code}")
                    logger.info(f"     Confidence: {r.confidence_score:.1f}")
                    logger.info(f"     Sources: {r.source_count} ({', '.join([ds.source for ds in r.data_sources])})")
                    logger.info(f"     Alcohol license: {'Yes' if r.has_alcohol_license else 'No'}")
            
            # Step 4: Upload to Supabase
            if test_mode:
                logger.info("\n[4/5] ⚠️  TEST MODE: Skipping upload to Supabase")
                logger.info("Run without --test flag to upload data")
            else:
                logger.info("\n[4/5] Uploading to Supabase...")
                upload_results = self.supabase.insert_restaurants(restaurants)
                
                self.stats['restaurants_inserted'] = upload_results['inserted']
                self.stats['restaurants_updated'] = upload_results['updated']
                self.stats['restaurants_failed'] = upload_results['failed']
                
                logger.info(f"  - Inserted: {upload_results['inserted']}")
                logger.info(f"  - Updated: {upload_results['updated']}")
                logger.info(f"  - Failed: {upload_results['failed']}")
            
            # Step 5: Verify and show statistics
            logger.info("\n[5/5] Pipeline complete! Fetching statistics...")
            
            if not test_mode:
                db_stats = self.supabase.get_stats()
                logger.info(f"\n📊 Database Statistics:")
                logger.info(f"  - Total restaurants: {db_stats.get('total_restaurants', 0)}")
                logger.info(f"  - High confidence (>=70): {db_stats.get('high_confidence', 0)}")
                logger.info(f"  - With alcohol license: {db_stats.get('with_alcohol_license', 0)}")
            
            self.stats['end_time'] = datetime.now()
            self.stats['duration_seconds'] = (self.stats['end_time'] - self.stats['start_time']).total_seconds()
            
            logger.info("\n" + "=" * 60)
            logger.info("ETL PIPELINE COMPLETE")
            logger.info("=" * 60)
            logger.info(f"Duration: {self.stats['duration_seconds']:.1f} seconds")
            logger.info(f"Records processed: {total_records}")
            logger.info(f"Restaurants created: {self.stats['restaurants_created']}")
            
            if not test_mode:
                logger.info(f"Restaurants inserted: {self.stats['restaurants_inserted']}")
                logger.info(f"Restaurants updated: {self.stats['restaurants_updated']}")
                if self.stats['restaurants_failed'] > 0:
                    logger.warning(f"⚠️  Restaurants failed: {self.stats['restaurants_failed']}")
            
            return True
        
        except Exception as e:
            logger.error(f"\n❌ Pipeline failed: {e}", exc_info=True)
            return False


class IncrementalETLPipeline:
    """
    ETL pipeline for processing incremental CSV files
    Only loads restaurants not already in the database
    """
    
    def __init__(self, csv_file: Path, supabase_url: str = None, supabase_key: str = None):
        """
        Initialize incremental ETL pipeline
        
        Args:
            csv_file: Path to incremental CSV file
            supabase_url: Supabase project URL
            supabase_key: Supabase API key
        """
        self.csv_file = Path(csv_file)
        self.supabase = SupabaseManager(supabase_url, supabase_key)
        self.loader = IncrementalCSVLoader(self.csv_file.parent)
        self.matcher = DataMatcher()
        
        self.stats = {
            'start_time': None,
            'end_time': None,
            'duration_seconds': 0,
            'records_loaded': 0,
            'records_already_exist': 0,
            'records_new': 0,
            'restaurants_created': 0,
            'restaurants_inserted': 0,
            'restaurants_updated': 0,
            'restaurants_failed': 0
        }
    
    def run(self, test_mode: bool = False):
        """
        Run the incremental ETL pipeline
        
        Args:
            test_mode: If True, only process first 100 records and don't upload
        """
        try:
            self.stats['start_time'] = datetime.now()
            
            logger.info("=" * 60)
            logger.info("RESTAURANT FINDER - INCREMENTAL ETL PIPELINE")
            logger.info("=" * 60)
            
            # Step 1: Test Supabase connection
            logger.info("\n[1/5] Testing Supabase connection...")
            if not self.supabase.test_connection():
                raise Exception("Supabase connection test failed")
            
            # Step 2: Load data from CSV
            logger.info("\n[2/5] Loading data from CSV...")
            raw_restaurants = self.loader.load(str(self.csv_file))
            self.stats['records_loaded'] = len(raw_restaurants)
            logger.info(f"Loaded {len(raw_restaurants)} records from CSV")
            
            # Step 3: Filter to only new restaurants
            logger.info("\n[3/5] Filtering to new restaurants only...")
            new_restaurants = []
            for restaurant in raw_restaurants:
                existing = self.supabase._find_existing_restaurant(
                    restaurant.street_address,
                    restaurant.zip_code
                )
                if existing:
                    self.stats['records_already_exist'] += 1
                else:
                    new_restaurants.append(restaurant)
                    self.stats['records_new'] += 1
            
            logger.info(f"Found {len(new_restaurants)} new restaurants")
            logger.info(f"  - Already in database: {self.stats['records_already_exist']}")
            logger.info(f"  - New to database: {self.stats['records_new']}")
            
            if len(new_restaurants) == 0:
                logger.info("\nNo new restaurants to add. Exiting.")
                self.stats['end_time'] = datetime.now()
                self.stats['duration_seconds'] = (self.stats['end_time'] - self.stats['start_time']).total_seconds()
                return True
            
            # Test mode: limit records
            if test_mode:
                logger.info("\n⚠️  TEST MODE: Limiting to first 10 new restaurants")
                new_restaurants = new_restaurants[:10]
            
            # Step 4: Match new records with other data sources
            logger.info("\n[4/5] Matching data with other sources...")
            restaurants = self.matcher.match_records(
                alcohol_permits=[],
                building_permits=[],
                health_inspections=[],
                business_registry=new_restaurants
            )
            
            self.stats['restaurants_created'] = len(restaurants)
            logger.info(f"Created {len(restaurants)} unified restaurant records")
            
            # Show sample of records
            if restaurants:
                logger.info("\n📊 Sample restaurants being added:")
                for i, r in enumerate(restaurants[:5], 1):
                    logger.info(f"  {i}. {r.business_name}")
                    logger.info(f"     Address: {r.street_address}, {r.city} {r.zip_code}")
                    logger.info(f"     Confidence: {r.confidence_score:.1f}")
            
            # Step 5: Upload to Supabase
            if test_mode:
                logger.info("\n[5/5] ⚠️  TEST MODE: Skipping upload to Supabase")
                logger.info("Run without --test flag to upload data")
            else:
                logger.info("\n[5/5] Uploading to Supabase...")
                upload_results = self.supabase.insert_restaurants(restaurants)
                
                self.stats['restaurants_inserted'] = upload_results['inserted']
                self.stats['restaurants_updated'] = upload_results['updated']
                self.stats['restaurants_failed'] = upload_results['failed']
                
                logger.info(f"  - Inserted: {upload_results['inserted']}")
                logger.info(f"  - Updated: {upload_results['updated']}")
                logger.info(f"  - Failed: {upload_results['failed']}")
            
            # Final stats
            self.stats['end_time'] = datetime.now()
            self.stats['duration_seconds'] = (self.stats['end_time'] - self.stats['start_time']).total_seconds()
            
            logger.info("\n" + "=" * 60)
            logger.info("INCREMENTAL ETL PIPELINE COMPLETE")
            logger.info("=" * 60)
            logger.info(f"Duration: {self.stats['duration_seconds']:.1f} seconds")
            logger.info(f"CSV records loaded: {self.stats['records_loaded']}")
            logger.info(f"Already in database: {self.stats['records_already_exist']}")
            logger.info(f"New to database: {self.stats['records_new']}")
            logger.info(f"Restaurants created: {self.stats['restaurants_created']}")
            
            if not test_mode:
                logger.info(f"Restaurants inserted: {self.stats['restaurants_inserted']}")
                logger.info(f"Restaurants updated: {self.stats['restaurants_updated']}")
                if self.stats['restaurants_failed'] > 0:
                    logger.warning(f"⚠️  Restaurants failed: {self.stats['restaurants_failed']}")
            
            return True
        
        except Exception as e:
            logger.error(f"\n❌ Pipeline failed: {e}", exc_info=True)
            return False


def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(
        description='Restaurant Finder ETL Pipeline - Load and corroborate data into Supabase'
    )
    
    parser.add_argument(
        '--data-path',
        type=str,
        default='.',
        help='Path to directory containing data files (default: current directory)'
    )
    
    parser.add_argument(
        '--csv',
        type=str,
        default=None,
        help='Path to incremental CSV file to load (enables incremental mode)'
    )
    
    parser.add_argument(
        '--test',
        action='store_true',
        help='Run in test mode (process only limited records, skip upload)'
    )
    
    parser.add_argument(
        '--clear',
        action='store_true',
        help='Clear all existing data before upload (DANGEROUS!)'
    )
    
    args = parser.parse_args()
    
    try:
        # Incremental mode: load from CSV
        if args.csv:
            logger.info("Running in INCREMENTAL MODE")
            pipeline = IncrementalETLPipeline(args.csv)
            success = pipeline.run(test_mode=args.test)
        
        # Full pipeline mode: load from all sources
        else:
            logger.info("Running in FULL PIPELINE MODE")
            pipeline = ETLPipeline(args.data_path)
            
            # Clear data if requested
            if args.clear:
                logger.warning("\n⚠️  CLEARING ALL EXISTING DATA")
                response = input("Are you sure? Type 'yes' to confirm: ")
                if response.lower() == 'yes':
                    pipeline.supabase.clear_all_data()
                else:
                    logger.info("Clear cancelled")
                    return
            
            # Run pipeline
            success = pipeline.run(test_mode=args.test)
        
        sys.exit(0 if success else 1)
    
    except KeyboardInterrupt:
        logger.info("\n\nPipeline interrupted by user")
        sys.exit(1)
    
    except Exception as e:
        logger.error(f"\nFatal error: {e}", exc_info=True)
        sys.exit(1)


if __name__ == '__main__':
    main()
