#!/usr/bin/env python3
"""
Memory Test: Monitor Memory Usage
Tests memory usage during operations to ensure it stays reasonable
"""

import tracemalloc
from agents.california_sos_search import search_llc_and_scrape, get_browser_pool
import gc


def test_memory():
    """Test memory usage during operations"""
    
    print("\n" + "="*60)
    print("TEST 5: Memory Usage Test")
    print("="*60 + "\n")

    # Start tracing
    tracemalloc.start()

    # Get memory before
    gc.collect()
    snapshot1 = tracemalloc.take_snapshot()

    print("[TEST 5a] Initial memory snapshot taken")

    # Run a search
    print("\n[TEST 5b] Running business search...")
    result = search_llc_and_scrape("Yi Cha LLC", headless=True)

    # Get memory after
    gc.collect()
    snapshot2 = tracemalloc.take_snapshot()

    print("\n[TEST 5c] Final memory snapshot taken")

    # Get current memory
    current, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    # Calculate diff
    top_stats = snapshot2.compare_to(snapshot1, 'lineno')

    print("\n" + "-"*60)
    print("MEMORY STATISTICS:")
    print("-"*60)
    print(f"\nCurrent Memory: {current / 1024 / 1024:.2f} MB")
    print(f"Peak Memory: {peak / 1024 / 1024:.2f} MB")

    print("\nTop 5 Memory-Consuming Locations:")
    for stat in top_stats[:5]:
        print(stat)

    if peak / 1024 / 1024 > 500:
        print(f"\n⚠️  WARNING: Peak memory {peak / 1024 / 1024:.2f}MB exceeds 500MB")
        print("Monitor this during production use")
        return False
    else:
        print(f"\n✅ PASS: Memory usage is reasonable ({peak / 1024 / 1024:.2f}MB)")

    print("\n" + "="*60)
    print("✅ MEMORY TEST COMPLETED!")
    print("="*60 + "\n")
    return True


if __name__ == "__main__":
    success = test_memory()
    exit(0 if success else 1)
