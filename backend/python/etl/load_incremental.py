#!/usr/bin/env python3
"""
Convenience script for loading incremental restaurant CSV data
Usage: python load_incremental.py [--csv PATH] [--test]
"""
import sys
import argparse
import os
from pathlib import Path

# Add parent directory to path to import modules
sys.path.insert(0, str(Path(__file__).parent))

from pipeline import IncrementalETLPipeline
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def main():
    parser = argparse.ArgumentParser(
        description='Load incremental restaurant data from CSV into Supabase'
    )
    
    parser.add_argument(
        '--csv',
        type=str,
        default='data/Restaurants_in_LA_20251016.csv',
        help='Path to CSV file to load (default: data/Restaurants_in_LA_20251016.csv)'
    )
    
    parser.add_argument(
        '--test',
        action='store_true',
        help='Run in test mode (process only 10 records, skip upload)'
    )
    
    args = parser.parse_args()
    
    try:
        csv_path = Path(args.csv)
        
        # Resolve relative paths from the script directory
        if not csv_path.is_absolute():
            csv_path = Path(__file__).parent / csv_path
        
        if not csv_path.exists():
            print(f"Error: CSV file not found: {csv_path}")
            sys.exit(1)
        
        print(f"Loading CSV: {csv_path}")
        
        pipeline = IncrementalETLPipeline(csv_path)
        success = pipeline.run(test_mode=args.test)
        
        sys.exit(0 if success else 1)
    
    except KeyboardInterrupt:
        print("\n\nOperation cancelled by user")
        sys.exit(1)
    
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == '__main__':
    main()
