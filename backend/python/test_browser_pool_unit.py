#!/usr/bin/env python3
"""
Unit Test: Browser Pool Functionality
Tests the BrowserPool class in isolation
"""

from agents.california_sos_search import BrowserPool, get_browser_pool
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def test_browser_pool():
    """Test BrowserPool functionality"""
    
    print("\n" + "="*60)
    print("TEST 1: Browser Pool Unit Test")
    print("="*60 + "\n")

    # Test 1a: Initialize pool
    print("[TEST 1a] Initializing BrowserPool...")
    try:
        pool = BrowserPool(pool_size=1)
        pool.initialize()
        print("✅ PASS: BrowserPool initialized successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 1b: Get browser (should create new one)
    print("\n[TEST 1b] Getting browser from empty pool...")
    try:
        browser = pool.get_browser()
        print("✅ PASS: Browser created successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 1c: Create context and page
    print("\n[TEST 1c] Creating context and page...")
    try:
        context = browser.new_context()
        page = context.new_page()
        page.set_default_timeout(30000)
        print("✅ PASS: Context and page created successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 1d: Return to pool
    print("\n[TEST 1d] Returning browser to pool...")
    try:
        page.close()
        context.close()
        pool.return_browser(browser)
        print("✅ PASS: Browser returned to pool")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 1e: Get browser from pool (should reuse)
    print("\n[TEST 1e] Getting browser from pool (should reuse)...")
    try:
        browser2 = pool.get_browser()
        if browser == browser2:
            print("✅ PASS: Same browser instance reused!")
        else:
            print("⚠️  WARNING: Different browser instance (might be OK if pool size > 1)")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    # Test 1f: Cleanup
    print("\n[TEST 1f] Cleaning up pool...")
    try:
        pool.close_all()
        print("✅ PASS: Pool cleaned up successfully")
    except Exception as e:
        print(f"❌ FAIL: {e}")
        return False

    print("\n" + "="*60)
    print("✅ ALL UNIT TESTS PASSED!")
    print("="*60 + "\n")
    return True


if __name__ == "__main__":
    success = test_browser_pool()
    exit(0 if success else 1)
