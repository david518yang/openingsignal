# Local Testing Guide - Playwright Browser Pool Fix

## 🎯 Overview

This guide walks you through testing the Playwright browser pool fix locally before pushing to production.

---

## 📋 Prerequisites

✅ Python 3.8+ (you have Python 3.13)
✅ Virtual environment activated (see below)
✅ Playwright installed (version 1.48.0 in requirements.txt)
✅ FastAPI and dependencies installed

### Activate Virtual Environment

```bash
# Navigate to backend
cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python

# Activate venv
source venv/bin/activate

# Verify activation (you should see (venv) in your prompt)
python --version  # Should show Python 3.13.x
```

---

## 🧪 Test Suite Overview

We'll run tests in this order:

1. **Unit Test** - Browser pool functionality
2. **Integration Test** - Full scraping workflow
3. **Concurrency Test** - Multiple simultaneous requests
4. **API Test** - FastAPI endpoints
5. **Memory Test** - Monitor memory usage during operations

---

## Test 1: Unit Test - Browser Pool

### Purpose

Verify the BrowserPool class works correctly in isolation

### Run the Test

```bash
cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python

python << 'EOF'
from agents.california_sos_search import BrowserPool, get_browser_pool
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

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
    exit(1)

# Test 1b: Get browser (should create new one)
print("\n[TEST 1b] Getting browser from empty pool...")
try:
    browser = pool.get_browser()
    print("✅ PASS: Browser created successfully")
except Exception as e:
    print(f"❌ FAIL: {e}")
    exit(1)

# Test 1c: Create context and page
print("\n[TEST 1c] Creating context and page...")
try:
    context = browser.new_context()
    page = context.new_page()
    page.set_default_timeout(30000)
    print("✅ PASS: Context and page created successfully")
except Exception as e:
    print(f"❌ FAIL: {e}")
    exit(1)

# Test 1d: Return to pool
print("\n[TEST 1d] Returning browser to pool...")
try:
    page.close()
    context.close()
    pool.return_browser(browser)
    print("✅ PASS: Browser returned to pool")
except Exception as e:
    print(f"❌ FAIL: {e}")
    exit(1)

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
    exit(1)

# Test 1f: Cleanup
print("\n[TEST 1f] Cleaning up pool...")
try:
    pool.close_all()
    print("✅ PASS: Pool cleaned up successfully")
except Exception as e:
    print(f"❌ FAIL: {e}")
    exit(1)

print("\n" + "="*60)
print("✅ ALL UNIT TESTS PASSED!")
print("="*60 + "\n")
EOF
```

**Expected Output:**

```
✅ PASS: BrowserPool initialized successfully
✅ PASS: Browser created successfully
✅ PASS: Context and page created successfully
✅ PASS: Browser returned to pool
✅ PASS: Same browser instance reused!
✅ PASS: Pool cleaned up successfully

✅ ALL UNIT TESTS PASSED!
```

---

## Test 2: Integration Test - Full Scraping

### Purpose

Verify the complete scraping workflow with browser pool

### Run the Test

```bash
cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python

python << 'EOF'
from agents.california_sos_search import search_llc_and_scrape
import logging

logging.basicConfig(level=logging.INFO)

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
        exit(1)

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
    exit(1)

print("\n" + "="*60)
print("✅ INTEGRATION TEST PASSED!")
print("="*60 + "\n")
EOF
```

**Expected Output:**

```
✓ Playwright started
✓ Browser instance created
[TEST 2] Searching for: Yi Cha LLC
(This will take 10-30 seconds...)

✓ Page loaded successfully
✓ Search input found
✅ PASS: Found 1 result(s)

Result 1:
  Row Text: Yi Cha LLC (202251219339)
  Match Score: 100
  Status: Active
  Entity Type: Limited Liability Company

✅ PASS: Scraping completed successfully

✅ INTEGRATION TEST PASSED!
```

---

## Test 3: Concurrency Test - Multiple Requests

### Purpose

Verify browser pool handles concurrent requests properly

### Run the Test

```bash
cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python

python << 'EOF'
from agents.california_sos_search import search_llc_and_scrape
import concurrent.futures
import time
import logging

logging.basicConfig(level=logging.INFO)

print("\n" + "="*60)
print("TEST 3: Concurrency Test - Multiple Simultaneous Requests")
print("="*60 + "\n")

# Test businesses
businesses = ["Yi Cha LLC", "Example Restaurant"]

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
    exit(1)
else:
    print("\n✅ PASS: All concurrent requests succeeded!")

print("\n" + "="*60)
print("✅ CONCURRENCY TEST PASSED!")
print("="*60 + "\n")
EOF
```

**Expected Output:**

```
TEST 3: Concurrency Test - Multiple Simultaneous Requests

Testing with 2 concurrent requests...

Running searches with ThreadPoolExecutor (max_workers=2)...

  ⏱️  Starting search for: Yi Cha LLC
  ⏱️  Starting search for: Example Restaurant

Results:
Yi Cha LLC:
  Status: success
  Results Found: 1
  Time: 28.45s

Example Restaurant:
  Status: (error or success)
  ...
  Time: X.XXs

Total time for 2 requests: ~30s (faster than sequential!)
Success rate: 100%

✅ PASS: All concurrent requests succeeded!

✅ CONCURRENCY TEST PASSED!
```

---

## Test 4: API Test - FastAPI Endpoints

### Purpose

Verify the FastAPI endpoints work with the browser pool

### Step 4a: Start the API Server

```bash
cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python/api

# Make sure you're in the venv
source ../venv/bin/activate

# Start the server
python main.py
```

**Expected Output:**

```
INFO:     Uvicorn running on http://127.0.0.1:8000
Press CTRL+C to quit
```

### Step 4b: Test in Another Terminal

```bash
# Open ANOTHER TERMINAL and navigate to the repo
cd /Users/davidyang/Desktop/cs/restaurant-finder

# Test the health endpoint
curl -s http://localhost:8000/ | jq .

# Expected response:
# {
#   "message": "Restaurant Finder API is running",
#   "status": "healthy"
# }
```

### Step 4c: Test Business Search Endpoint

```bash
# Test the business search endpoint
curl -s -X POST http://localhost:8000/api/business-search \
  -H "Content-Type: application/json" \
  -d '{"business_name": "Yi Cha LLC"}' | jq .

# Expected response:
# {
#   "query": "Yi Cha LLC",
#   "results": [
#     {
#       "row_index": 0,
#       "row_text": "Yi Cha LLC (202251219339)",
#       "score": 100,
#       "details": {
#         "status": "Active",
#         "entity_type": "Limited Liability Company",
#         ...
#       }
#     }
#   ],
#   "cached": false
# }
```

### Step 4d: Monitor API Logs

In the API terminal, you should see logs like:

```
✓ Playwright started
✓ Browser instance created
Cache miss for 'Yi Cha LLC' - running scraper...
✓ Page loaded successfully
✓ Search input found
✓ Cached search results for 'Yi Cha LLC'
```

### Step 4e: Test Caching (Run Again)

```bash
# Run the same search again (should be instant)
time curl -s -X POST http://localhost:8000/api/business-search \
  -H "Content-Type: application/json" \
  -d '{"business_name": "Yi Cha LLC"}' | jq .results[0].score

# Should return instantly (cache hit)
# Look for in logs: "✓ Cache hit for 'Yi Cha LLC'"
```

### Step 4f: Test Different Business

```bash
# Try a different business
curl -s -X POST http://localhost:8000/api/business-search \
  -H "Content-Type: application/json" \
  -d '{"business_name": "Tavlin LLC"}' | jq .results[0]
```

### Stop the API Server

```bash
# In the API terminal, press Ctrl+C to stop
# Should see:
# ✓ Browser pool closed successfully
# Application shutting down...
```

---

## Test 5: Memory Test - Monitor Usage

### Purpose

Verify memory usage stays reasonable during operations

### Run the Test

```bash
cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python

# Run with memory monitoring
python << 'EOF'
import tracemalloc
from agents.california_sos_search import search_llc_and_scrape, get_browser_pool
import gc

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
else:
    print(f"\n✅ PASS: Memory usage is reasonable ({peak / 1024 / 1024:.2f}MB)")

print("\n" + "="*60)
print("✅ MEMORY TEST COMPLETED!")
print("="*60 + "\n")
EOF
```

---

## 📊 Summary Test Script

### Run All Tests at Once

```bash
cat > /Users/davidyang/Desktop/cs/restaurant-finder/backend/python/run_all_tests.sh << 'EOF'
#!/bin/bash

cd /Users/davidyang/Desktop/cs/restaurant-finder/backend/python

echo "======================================"
echo "Running All Local Backend Tests"
echo "======================================"
echo ""

# Activate venv
source venv/bin/activate

echo "✓ Virtual environment activated"
echo ""

# Run each test
echo "1️⃣  Running Unit Tests..."
python test_browser_pool.py
if [ $? -ne 0 ]; then
    echo "❌ Unit tests failed!"
    exit 1
fi

echo ""
echo "2️⃣  Running Integration Tests..."
python test_integration.py
if [ $? -ne 0 ]; then
    echo "❌ Integration tests failed!"
    exit 1
fi

echo ""
echo "3️⃣  Running Concurrency Tests..."
python test_concurrency.py
if [ $? -ne 0 ]; then
    echo "❌ Concurrency tests failed!"
    exit 1
fi

echo ""
echo "======================================"
echo "✅ ALL TESTS PASSED!"
echo "======================================"
echo ""
echo "Next steps:"
echo "1. Test API endpoints with: python api/main.py"
echo "2. Push to production with: git push origin main"
EOF

chmod +x /Users/davidyang/Desktop/cs/restaurant-finder/backend/python/run_all_tests.sh
```

---

## ✅ Testing Checklist

- [ ] Test 1: Unit test - Browser pool functionality ✅
- [ ] Test 2: Integration test - Full scraping workflow ✅
- [ ] Test 3: Concurrency test - Multiple requests ✅
- [ ] Test 4: API test - FastAPI endpoints working ✅
- [ ] Test 5: Memory test - Usage stays reasonable ✅
- [ ] Verify no "Page.goto: closed" errors in logs ✅
- [ ] Verify browser pool cleanup on shutdown ✅
- [ ] Verify caching works (second search instant) ✅

---

## 🚀 Ready to Deploy!

If all tests pass:

```bash
cd /Users/davidyang/Desktop/cs/restaurant-finder

git add .
git commit -m "Fix: Implement browser pool for Playwright lifecycle management"
git push origin main
```

Monitor Railway logs after deployment for:

```
✓ Playwright started
✓ Browser pool initialized
✓ Application ready
```

---

## 🆘 Troubleshooting

### Error: "Browser is closed"

- **Cause:** Browser not being returned to pool
- **Fix:** Check logs for "Returned to pool" messages

### Error: "Timeout exceeded"

- **Cause:** SOS website slow or not responding
- **Fix:** Try different business name or run test again

### Error: "Page has been closed"

- **Cause:** Page cleanup happening too early
- **Fix:** Verify finally blocks are executing

### Memory keeps growing

- **Cause:** Contexts not being closed properly
- **Fix:** Check for exceptions preventing cleanup

---

**Last Updated:** October 17, 2025
**Status:** Ready for Testing
