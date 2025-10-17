#!/usr/bin/env python3
"""
Integration Test: Full Scraping Workflow
Tests the complete search_llc_and_scrape function with browser pool
"""

from agents.california_sos_search import search_llc_and_scrape
import logging

logging.basicConfig(level=logging.INFO)


def test_integration():
    """Test complete scraping workflow"""
    
    print("\n" + "="*60)
    print("TEST 2: Integration Test - Full Scraping Workflow")
    print("="*60 + "\n")

    # Test with a real business name
    business_name = "Yi Cha LLC"
    print(f"[TEST 2] Searching for: {business_name}")
    print("(This will take 10-30 seconds...)\n")

    try:
        result = search_llc_and_scrape(business_name, headless=True)
        
        # Check for errors
        if "error" in result:
            print(f"❌ FAIL: {result['error']}")
            return False
        
        # Check for results
        if "results" in result and len(result["results"]) > 0:
            print(f"✅ PASS: Found {len(result['results'])} result(s)")
            
            # Show details
            for i, res in enumerate(result["results"]):
                print(f"\nResult {i+1}:")
                print(f"  Row Text: {res.get('row_text', 'N/A')[:50]}...")
                print(f"  Match Score: {res.get('score', 'N/A')}")
                if res.get('details'):
                    print(f"  Status: {res['details'].get('status', 'N/A')}")
                    print(f"  Entity Type: {res['details'].get('entity_type', 'N/A')}")
        else:
            print("⚠️  WARNING: No results found (business might not exist)")
        
        print("\n✅ PASS: Scraping completed successfully")
        
    except Exception as e:
        print(f"❌ FAIL: {e}")
        import traceback
        traceback.print_exc()
        return False

    print("\n" + "="*60)
    print("✅ INTEGRATION TEST PASSED!")
    print("="*60 + "\n")
    return True


if __name__ == "__main__":
    success = test_integration()
    exit(0 if success else 1)
