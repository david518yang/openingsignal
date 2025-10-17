#!/usr/bin/env python3
"""
Concurrency Test: Multiple Simultaneous Requests
Tests browser pool handling of concurrent requests
"""

from agents.california_sos_search import search_llc_and_scrape
import concurrent.futures
import time
import logging

logging.basicConfig(level=logging.INFO)


def test_concurrency():
    """Test concurrent requests handling"""
    
    print("\n" + "="*60)
    print("TEST 3: Concurrency Test - Multiple Simultaneous Requests")
    print("="*60 + "\n")

    # Test businesses (using real businesses that exist in CA SOS)
    businesses = ["Yi Cha LLC", "Tavlin LLC"]

    print(f"Testing with {len(businesses)} concurrent requests...\n")

    def test_search(name):
        start = time.time()
        print(f"  ⏱️  Starting search for: {name}")
        try:
            result = search_llc_and_scrape(name, headless=True, use_browser_pool=True)
            elapsed = time.time() - start
            
            if "error" in result:
                return {
                    "business": name,
                    "status": "error",
                    "error": result["error"],
                    "time": elapsed
                }
            else:
                return {
                    "business": name,
                    "status": "success",
                    "results": len(result.get("results", [])),
                    "time": elapsed
                }
        except Exception as e:
            elapsed = time.time() - start
            return {
                "business": name,
                "status": "exception",
                "error": str(e),
                "time": elapsed
            }

    # Run concurrent searches
    print("Running searches with ThreadPoolExecutor (max_workers=2)...\n")
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(test_search, name) for name in businesses]
        results = [f.result() for f in concurrent.futures.as_completed(futures)]

    # Print results
    total_time = sum(r["time"] for r in results)
    errors = [r for r in results if r["status"] != "success"]

    print("\n" + "-"*60)
    print("RESULTS:")
    print("-"*60)

    for result in results:
        print(f"\n{result['business']}:")
        print(f"  Status: {result['status']}")
        if result["status"] == "success":
            print(f"  Results Found: {result['results']}")
        else:
            print(f"  Error: {result.get('error', 'Unknown')}")
        print(f"  Time: {result['time']:.2f}s")

    print("-"*60)
    print(f"\nTotal time for {len(businesses)} requests: {total_time:.2f}s")
    print(f"Success rate: {((len(results) - len(errors)) / len(results) * 100):.0f}%")

    if errors:
        print(f"\n❌ FAIL: {len(errors)} request(s) failed")
        return False
    else:
        print("\n✅ PASS: All concurrent requests succeeded!")

    print("\n" + "="*60)
    print("✅ CONCURRENCY TEST PASSED!")
    print("="*60 + "\n")
    return True


if __name__ == "__main__":
    success = test_concurrency()
    exit(0 if success else 1)
