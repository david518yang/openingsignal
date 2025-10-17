#!/usr/bin/env python3
"""
Railway-Specific Test for Browser Pool Fix
Tests the Railway-optimized browser pool implementation
"""

from agents.california_sos_search import search_llc_and_scrape_async, get_railway_browser
import logging
import os

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


async def test_railway_browser_pool():
    """Test Railway browser pool functionality"""
    
    print("\n" + "="*60)
    print("RAILWAY BROWSER POOL TEST")
    print("="*60 + "\n")

    # Test 1: Initialize Railway browser
    print("[TEST 1] Initializing Railway Browser...")
    try:
        browser = await get_railway_browser()
        print("✅ PASS: Railway Browser initialized successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 2: Create context and page
    print("\n[TEST 2] Creating context and page...")
    try:
        context = await browser.new_context()
        page = await context.new_page()
        await page.set_default_timeout(60000)  # Railway timeout
        print("✅ PASS: Context and page created successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 3: Test page navigation (Railway-specific)
    print("\n[TEST 3] Testing page navigation...")
    try:
        await page.goto("https://httpbin.org/get", wait_until="load", timeout=30000)
        print("✅ PASS: Page navigation successful")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 4: Cleanup
    print("\n[TEST 4] Cleaning up...")
    try:
        await page.close()
        await context.close()
        print("✅ PASS: Context and page closed successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    print("\n" + "="*60)
    print("✅ ALL RAILWAY TESTS PASSED!")
    print("="*60 + "\n")
    return True


async def test_railway_scraping():
    """Test Railway-optimized scraping"""
    
    print("\n" + "="*60)
    print("RAILWAY SCRAPING TEST")
    print("="*60 + "\n")

    business_name = "Yi Cha LLC"
    print(f"[TEST] Searching for: {business_name}")
    print("(This will take 15-45 seconds on Railway...)\n")

    try:
        result = await search_llc_and_scrape_async(business_name, headless=True)
        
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
        
        print("\n✅ PASS: Railway scraping completed successfully")
        
    except Exception as e:
        print(f"❌ FAIL: {e}")
        import traceback
        traceback.print_exc()
        return False

    print("\n" + "="*60)
    print("✅ RAILWAY SCRAPING TEST PASSED!")
    print("="*60 + "\n")
    return True


async def main():
    print("🚀 Testing Railway-Optimized Browser Pool Fix")
    print("="*80)
    
    # Test Railway environment detection
    if os.getenv('RAILWAY_ENVIRONMENT'):
        print("✅ Running in Railway environment")
    else:
        print("⚠️  Not running in Railway environment (testing locally)")
    
    # Run tests
    success1 = await test_railway_browser_pool()
    success2 = await test_railway_scraping()
    
    if success1 and success2:
        print("🎉 ALL RAILWAY TESTS PASSED!")
        print("Ready for Railway deployment!")
        return True
    else:
        print("❌ Some Railway tests failed!")
        return False

if __name__ == "__main__":
    import asyncio
    success = asyncio.run(main())
    exit(0 if success else 1)
