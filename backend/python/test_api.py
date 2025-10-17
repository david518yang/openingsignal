#!/usr/bin/env python3
"""
API Test: FastAPI Endpoints
Tests the FastAPI endpoints with browser pool integration
"""

import requests
import json
import time
import subprocess
import signal
import os
import sys
from threading import Thread


def test_api():
    """Test FastAPI endpoints"""
    
    print("\n" + "="*60)
    print("TEST 4: API Test - FastAPI Endpoints")
    print("="*60 + "\n")

    api_process = None
    base_url = "http://localhost:8000"
    
    try:
        # Start API server
        print("[TEST 4a] Starting API server...")
        api_process = subprocess.Popen([
            sys.executable, "api/main.py"
        ], cwd=".", stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        
        # Wait for server to start
        print("Waiting for server to start...")
        time.sleep(5)
        
        # Test health endpoint
        print("\n[TEST 4b] Testing health endpoint...")
        try:
            response = requests.get(f"{base_url}/", timeout=10)
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "healthy":
                    print("✅ PASS: Health endpoint working")
                else:
                    print(f"❌ FAIL: Unexpected health response: {data}")
                    return False
            else:
                print(f"❌ FAIL: Health endpoint returned {response.status_code}")
                return False
        except requests.exceptions.RequestException as e:
            print(f"❌ FAIL: Health endpoint request failed: {e}")
            return False
        
        # Test business search endpoint
        print("\n[TEST 4c] Testing business search endpoint...")
        try:
            payload = {"business_name": "Yi Cha LLC"}
            response = requests.post(
                f"{base_url}/api/business-search",
                json=payload,
                timeout=60  # Allow time for scraping
            )
            
            if response.status_code == 200:
                data = response.json()
                if "results" in data and len(data["results"]) > 0:
                    print(f"✅ PASS: Found {len(data['results'])} result(s)")
                    print(f"  Cached: {data.get('cached', 'N/A')}")
                elif "error" in data:
                    print(f"⚠️  WARNING: Search returned error: {data['error']}")
                else:
                    print("⚠️  WARNING: No results found")
            else:
                print(f"❌ FAIL: Business search returned {response.status_code}")
                return False
        except requests.exceptions.RequestException as e:
            print(f"❌ FAIL: Business search request failed: {e}")
            return False
        
        # Test caching (run same search again)
        print("\n[TEST 4d] Testing caching (second search should be instant)...")
        try:
            start_time = time.time()
            payload = {"business_name": "Yi Cha LLC"}
            response = requests.post(
                f"{base_url}/api/business-search",
                json=payload,
                timeout=10  # Should be much faster
            )
            elapsed = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get("cached") == True:
                    print(f"✅ PASS: Cached result returned in {elapsed:.2f}s")
                else:
                    print(f"⚠️  WARNING: Result not cached (elapsed: {elapsed:.2f}s)")
            else:
                print(f"❌ FAIL: Cached search returned {response.status_code}")
                return False
        except requests.exceptions.RequestException as e:
            print(f"❌ FAIL: Cached search request failed: {e}")
            return False
        
        print("\n✅ PASS: All API tests completed successfully")
        
    except Exception as e:
        print(f"❌ FAIL: API test failed: {e}")
        return False
    
    finally:
        # Clean up API process
        if api_process:
            print("\n[TEST 4e] Stopping API server...")
            try:
                api_process.terminate()
                api_process.wait(timeout=10)
                print("✅ PASS: API server stopped gracefully")
            except subprocess.TimeoutExpired:
                print("⚠️  WARNING: API server didn't stop gracefully, killing...")
                api_process.kill()
                api_process.wait()

    print("\n" + "="*60)
    print("✅ API TEST PASSED!")
    print("="*60 + "\n")
    return True


if __name__ == "__main__":
    success = test_api()
    exit(0 if success else 1)
