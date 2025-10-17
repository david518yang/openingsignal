#!/usr/bin/env python3
"""
Recalculate confidence scores for all restaurants using new scoring logic
and delete entries with start dates in 2023 or before.

Usage:
    python recalculate_scores.py                    # Test mode (dry run)
    python recalculate_scores.py --apply            # Apply changes to database
    python recalculate_scores.py --apply --skip-old # Only update scores, don't delete
"""

import os
import sys
import argparse
from datetime import datetime
from pathlib import Path
from typing import Dict, List
import logging

# Add parent directory to path so we can import from sibling modules
sys.path.insert(0, str(Path(__file__).parent.parent))

from supabase_client import SupabaseManager
from models import Restaurant
from api.utils import calculate_confidence_score

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class ScoreRecalculator:
    """
    Recalculates confidence scores for all restaurants in the database
    and optionally deletes old entries.
    """
    
    def __init__(self, skip_delete: bool = False):
        """
        Initialize the recalculator
        
        Args:
            skip_delete: If True, only update scores, don't delete old entries
        """
        self.supabase = SupabaseManager()
        self.skip_delete = skip_delete
        self.stats = {
            'total_restaurants': 0,
            'scores_updated': 0,
            'avg_old_score': 0.0,
            'avg_new_score': 0.0,
            'restaurants_deleted': 0,
            'errors': 0,
        }
    
    def fetch_all_restaurants(self) -> List[Dict]:
        """Fetch all restaurants from database"""
        logger.info("Fetching all restaurants from database...")
        try:
            response = self.supabase.client.table('restaurants').select('*').execute()
            restaurants = response.data
            logger.info(f"Fetched {len(restaurants)} restaurants")
            return restaurants
        except Exception as e:
            logger.error(f"Error fetching restaurants: {e}")
            return []
    
    def calculate_new_score(self, restaurant_data: Dict) -> float:
        """Calculate new confidence score for a restaurant"""
        try:
            return calculate_confidence_score(restaurant_data)
        except Exception as e:
            logger.error(f"Error calculating score for {restaurant_data.get('business_name')}: {e}")
            return 0.0
    
    def identify_old_entries(self, restaurants: List[Dict]) -> List[str]:
        """
        Identify restaurants with start dates in 2023 or before
        
        Returns:
            List of restaurant IDs to delete
        """
        old_entries = []
        cutoff_year = 2023
        
        for restaurant in restaurants:
            start_date = restaurant.get('location_start_date')
            if not start_date:
                continue
            
            try:
                if isinstance(start_date, str):
                    start_date = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
                
                if start_date.year <= cutoff_year:
                    old_entries.append({
                        'id': restaurant['id'],
                        'name': restaurant.get('business_name', 'Unknown'),
                        'year': start_date.year
                    })
            except Exception as e:
                logger.warning(f"Error parsing date for {restaurant.get('business_name')}: {e}")
        
        return old_entries
    
    def recalculate_all_scores(self, restaurants: List[Dict], apply_changes: bool = False) -> Dict:
        """
        Recalculate scores for all restaurants
        
        Args:
            restaurants: List of restaurant dictionaries
            apply_changes: If True, update database; if False, just show what would change
        
        Returns:
            Statistics dictionary
        """
        logger.info(f"\n{'='*60}")
        logger.info(f"RECALCULATING CONFIDENCE SCORES")
        logger.info(f"{'='*60}")
        
        self.stats['total_restaurants'] = len(restaurants)
        
        old_scores = []
        new_scores = []
        updates = []
        
        # Calculate new scores for all restaurants
        logger.info(f"\nCalculating new scores for {len(restaurants)} restaurants...")
        
        for i, restaurant in enumerate(restaurants, 1):
            if i % 100 == 0:
                logger.info(f"  Processed {i}/{len(restaurants)}")
            
            try:
                restaurant_id = restaurant['id']
                old_score = restaurant.get('confidence_score', 0)
                new_score = self.calculate_new_score(restaurant)
                
                old_scores.append(old_score)
                new_scores.append(new_score)
                
                # Only track significant changes or new calculations
                if abs(new_score - old_score) >= 1:  # At least 1 point difference
                    updates.append({
                        'id': restaurant_id,
                        'name': restaurant.get('business_name', 'Unknown'),
                        'old_score': old_score,
                        'new_score': new_score,
                        'change': new_score - old_score
                    })
                    self.stats['scores_updated'] += 1
            
            except Exception as e:
                logger.error(f"Error processing restaurant {restaurant.get('business_name')}: {e}")
                self.stats['errors'] += 1
        
        # Calculate averages
        self.stats['avg_old_score'] = sum(old_scores) / len(old_scores) if old_scores else 0
        self.stats['avg_new_score'] = sum(new_scores) / len(new_scores) if new_scores else 0
        
        # Show preview of changes
        logger.info(f"\n📊 SCORE CHANGES PREVIEW:")
        logger.info(f"Total restaurants: {len(restaurants)}")
        logger.info(f"Restaurants with score changes: {len(updates)}")
        logger.info(f"Average old score: {self.stats['avg_old_score']:.1f}")
        logger.info(f"Average new score: {self.stats['avg_new_score']:.1f}")
        logger.info(f"Average change: {self.stats['avg_new_score'] - self.stats['avg_old_score']:+.1f}")
        
        # Show top improvements
        if updates:
            logger.info(f"\n🔝 Top 5 Score Improvements:")
            for update in sorted(updates, key=lambda x: x['change'], reverse=True)[:5]:
                logger.info(f"  {update['name']}: {update['old_score']:.0f} → {update['new_score']:.0f} ({update['change']:+.0f})")
            
            logger.info(f"\n⬇️  Top 5 Score Decreases:")
            for update in sorted(updates, key=lambda x: x['change'])[:5]:
                logger.info(f"  {update['name']}: {update['old_score']:.0f} → {update['new_score']:.0f} ({update['change']:+.0f})")
        
        # Apply changes if requested
        if apply_changes and updates:
            logger.info(f"\n{'='*60}")
            logger.info(f"APPLYING SCORE UPDATES TO DATABASE")
            logger.info(f"{'='*60}")
            
            for update in updates:
                try:
                    response = self.supabase.client.table('restaurants').update({
                        'confidence_score': update['new_score'],
                        'updated_at': datetime.now().isoformat()
                    }).eq('id', update['id']).execute()
                    
                    if response.data:
                        logger.debug(f"Updated {update['name']}: {update['old_score']:.0f} → {update['new_score']:.0f}")
                except Exception as e:
                    logger.error(f"Error updating {update['name']}: {e}")
                    self.stats['errors'] += 1
            
            logger.info(f"✅ Score updates complete")
        elif updates:
            logger.info(f"\n[DRY RUN] Would update {len(updates)} scores (use --apply to confirm)")
        
        return updates
    
    def delete_old_entries(self, restaurants: List[Dict], apply_changes: bool = False) -> int:
        """
        Delete restaurants with start dates in 2023 or before
        
        Args:
            restaurants: List of restaurant dictionaries
            apply_changes: If True, delete from database; if False, just show what would be deleted
        
        Returns:
            Number of deleted entries
        """
        if self.skip_delete:
            logger.info("\n⏭️  Skipping deletion (--skip-old flag set)")
            return 0
        
        logger.info(f"\n{'='*60}")
        logger.info(f"IDENTIFYING OLD ENTRIES (2023 or before)")
        logger.info(f"{'='*60}")
        
        old_entries = self.identify_old_entries(restaurants)
        
        if not old_entries:
            logger.info("No restaurants with start dates in 2023 or before found")
            return 0
        
        logger.info(f"\nFound {len(old_entries)} restaurants with start dates in 2023 or before:")
        
        # Group by year for display
        by_year = {}
        for entry in old_entries:
            year = entry['year']
            if year not in by_year:
                by_year[year] = []
            by_year[year].append(entry['name'])
        
        for year in sorted(by_year.keys()):
            count = len(by_year[year])
            logger.info(f"  {year}: {count} restaurants")
            for name in by_year[year][:3]:  # Show first 3 examples
                logger.info(f"    - {name}")
            if count > 3:
                logger.info(f"    ... and {count - 3} more")
        
        # Apply deletion if requested
        if apply_changes:
            logger.info(f"\n{'='*60}")
            logger.info(f"DELETING OLD ENTRIES FROM DATABASE")
            logger.info(f"{'='*60}")
            
            deleted_count = 0
            for entry in old_entries:
                try:
                    response = self.supabase.client.table('restaurants').delete().eq(
                        'id', entry['id']
                    ).execute()
                    deleted_count += 1
                    logger.debug(f"Deleted: {entry['name']} (ID: {entry['id']})")
                except Exception as e:
                    logger.error(f"Error deleting {entry['name']}: {e}")
                    self.stats['errors'] += 1
            
            self.stats['restaurants_deleted'] = deleted_count
            logger.info(f"✅ Deleted {deleted_count} old entries")
        else:
            logger.info(f"\n[DRY RUN] Would delete {len(old_entries)} entries (use --apply to confirm)")
        
        return len(old_entries)
    
    def run(self, apply_changes: bool = False):
        """
        Run the full recalculation process
        
        Args:
            apply_changes: If True, actually update the database
        """
        try:
            # Test Supabase connection
            logger.info("Testing Supabase connection...")
            if not self.supabase.test_connection():
                raise Exception("Supabase connection test failed")
            
            # Fetch all restaurants
            restaurants = self.fetch_all_restaurants()
            if not restaurants:
                logger.error("No restaurants found in database")
                return False
            
            # Recalculate scores
            self.recalculate_all_scores(restaurants, apply_changes)
            
            # Delete old entries
            self.delete_old_entries(restaurants, apply_changes)
            
            # Summary
            logger.info(f"\n{'='*60}")
            logger.info(f"SUMMARY")
            logger.info(f"{'='*60}")
            logger.info(f"Total restaurants processed: {self.stats['total_restaurants']}")
            logger.info(f"Scores updated: {self.stats['scores_updated']}")
            logger.info(f"Average old score: {self.stats['avg_old_score']:.1f}")
            logger.info(f"Average new score: {self.stats['avg_new_score']:.1f}")
            logger.info(f"Restaurants deleted: {self.stats['restaurants_deleted']}")
            logger.info(f"Errors encountered: {self.stats['errors']}")
            
            if apply_changes:
                logger.info(f"\n✅ Database has been updated")
            else:
                logger.info(f"\n⚠️  DRY RUN COMPLETE - Use --apply flag to apply changes")
            
            logger.info(f"{'='*60}\n")
            return True
        
        except Exception as e:
            logger.error(f"Fatal error: {e}", exc_info=True)
            return False


def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(
        description='Recalculate confidence scores and delete old restaurants'
    )
    
    parser.add_argument(
        '--apply',
        action='store_true',
        help='Apply changes to database (without this flag, only shows what would change)'
    )
    
    parser.add_argument(
        '--skip-old',
        action='store_true',
        help='Skip deletion of old entries, only update scores'
    )
    
    args = parser.parse_args()
    
    if not args.apply:
        logger.info("=" * 60)
        logger.info("DRY RUN MODE - No changes will be made to the database")
        logger.info("Add --apply flag to actually update the database")
        logger.info("=" * 60)
    
    recalculator = ScoreRecalculator(skip_delete=args.skip_old)
    success = recalculator.run(apply_changes=args.apply)
    
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()
