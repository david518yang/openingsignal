#!/usr/bin/env python3
"""
Test script to verify the California SOS search fix
Tests the retry logic and error handling
"""

import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent))

from california_sos_search import search_llc_and_scrape

def test_sos_search():
    """Test the SOS search with retry logic"""
    print("=" * 60)
    print("Testing California SOS Search with Improved Error Handling")
    print("=" * 60)
    
    # Test with a business name that should exist
    test_names = [
        "yi cha llc",
        "restaurant business",
    ]
    
    for name in test_names:
        print(f"\n\nTesting search for: '{name}'")
        print("-" * 60)
        
        try:
            result = search_llc_and_scrape(name, headless=True)
            
            if "error" in result:
                print(f"❌ Error: {result['error']}")
            elif result.get("results"):
                print(f"✅ Found {len(result['results'])} result(s)")
                for i, res in enumerate(result['results'][:2]):  # Show first 2
                    print(f"\n  Result {i+1}:")
                    print(f"    Row Text: {res.get('row_text', 'N/A')[:80]}...")
                    details = res.get('details', {})
                    if details:
                        for key, value in details.items():
                            if value:
                                print(f"    {key}: {value}")
            else:
                print("⚠️  No results found (but no error)")
                
        except Exception as e:
            print(f"❌ Exception: {str(e)[:200]}")
    
    print("\n" + "=" * 60)
    print("Test Complete")
    print("=" * 60)

if __name__ == "__main__":
    test_sos_search()
