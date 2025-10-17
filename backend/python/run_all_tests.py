#!/usr/bin/env python3
"""
Complete Test Suite Runner
Runs all tests for the Playwright browser pool fix
"""

import subprocess
import sys
import os
import time


def run_test(test_name, test_file):
    """Run a single test file"""
    print(f"\n{'='*60}")
    print(f"Running {test_name}")
    print(f"{'='*60}")
    
    try:
        result = subprocess.run([sys.executable, test_file], 
                              capture_output=True, text=True, timeout=300)
        
        print(result.stdout)
        if result.stderr:
            print("STDERR:", result.stderr)
        
        if result.returncode == 0:
            print(f"✅ {test_name} PASSED")
            return True
        else:
            print(f"❌ {test_name} FAILED (exit code: {result.returncode})")
            return False
            
    except subprocess.TimeoutExpired:
        print(f"❌ {test_name} TIMED OUT")
        return False
    except Exception as e:
        print(f"❌ {test_name} ERROR: {e}")
        return False


def main():
    """Run all tests"""
    
    print("🚀 Starting Complete Test Suite for Playwright Browser Pool Fix")
    print("="*80)
    
    # Change to the correct directory
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    
    # Define tests to run
    tests = [
        ("Unit Test - Browser Pool", "test_browser_pool_unit.py"),
        ("Integration Test - Full Scraping", "test_integration.py"),
        ("Concurrency Test - Multiple Requests", "test_concurrency.py"),
        ("Memory Test - Usage Monitoring", "test_memory.py"),
        ("API Test - FastAPI Endpoints", "test_api.py"),
    ]
    
    results = []
    start_time = time.time()
    
    for test_name, test_file in tests:
        if os.path.exists(test_file):
            success = run_test(test_name, test_file)
            results.append((test_name, success))
        else:
            print(f"⚠️  WARNING: Test file {test_file} not found, skipping...")
            results.append((test_name, False))
    
    # Summary
    total_time = time.time() - start_time
    passed = sum(1 for _, success in results if success)
    total = len(results)
    
    print(f"\n{'='*80}")
    print("TEST SUITE SUMMARY")
    print(f"{'='*80}")
    
    for test_name, success in results:
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
    
    print(f"\nResults: {passed}/{total} tests passed")
    print(f"Total time: {total_time:.2f} seconds")
    
    if passed == total:
        print("\n🎉 ALL TESTS PASSED! Ready for production deployment.")
        print("\nNext steps:")
        print("1. Review test results above")
        print("2. Deploy with: git push origin main")
        print("3. Monitor Railway logs for: '✓ Playwright started'")
        return True
    else:
        print(f"\n⚠️  {total - passed} test(s) failed. Please review and fix before deploying.")
        return False


if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
