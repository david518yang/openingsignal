# sos_search.py - Async API Version for Railway
from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeout, Page
import re
import time
import json
from typing import Optional, Dict, Any, List
import logging
import asyncio
import os
import sys
from pathlib import Path

# Add parent directory to import railway config
sys.path.insert(0, str(Path(__file__).parent.parent))
try:
    from .railway_config import get_railway_config
except:
    from railway_config import get_railway_config

# Configure logging for Railway
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Global browser instance for Railway (singleton pattern)
_railway_browser = None
_railway_playwright = None
_browser_lock = asyncio.Lock()

async def get_railway_browser():
    """Get or create Railway browser instance (singleton)"""
    global _railway_browser, _railway_playwright
    
    async with _browser_lock:
        if _railway_browser is None or _railway_browser.is_connected() is False:
            try:
                logger.info("🚀 Initializing Railway Playwright...")
                _railway_playwright = await async_playwright().start()
                
                # Railway-optimized browser arguments (minimal and stable)
                browser_args = [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-gpu',
                    '--disable-extensions',
                    '--no-zygote',
                    '--disable-background-networking',
                    '--disable-default-apps',
                    '--disable-sync',
                    '--hide-scrollbars',
                    '--mute-audio'
                ]
                
                # Add Railway-specific environment variables
                if os.getenv('RAILWAY_ENVIRONMENT'):
                    browser_args.extend([
                        '--disable-background-networking',
                        '--disable-sync',
                        '--disable-translate',
                        '--hide-scrollbars',
                        '--mute-audio',
                        '--no-default-browser-check',
                        '--no-pings',
                        '--no-first-run',
                        '--disable-default-apps',
                    ])
                
                _railway_browser = await _railway_playwright.chromium.launch(headless=True, args=browser_args)

                # Add disconnect handler to detect crashes
                def on_disconnect():
                    logger.warning("⚠️ Railway browser disconnected!")

                _railway_browser.once("disconnected", on_disconnect)
                logger.info("✅ Railway browser created successfully")
                
            except Exception as e:
                logger.error(f"❌ Failed to create Railway browser: {e}")
                raise
        
        return _railway_browser

async def close_railway_browser():
    """Close Railway browser instance"""
    global _railway_browser, _railway_playwright
    
    async with _browser_lock:
        try:
            if _railway_browser and _railway_browser.is_connected():
                await _railway_browser.close()
                logger.info("✅ Railway browser closed")
            
            if _railway_playwright:
                await _railway_playwright.stop()
                logger.info("✅ Railway Playwright stopped")
                
        except Exception as e:
            logger.error(f"❌ Error closing Railway browser: {e}")
        finally:
            _railway_browser = None
            _railway_playwright = None

def extract_details_from_drawer(drawer_text):
    """Extract structured details from the drawer text"""
    details = {
        "initial_filing_date": None,
        "status": None,
        "entity_type": None,
        "principal_address": None,
        "mailing_address": None,
        "agent": None
    }
    
    if not drawer_text:
        return details
    
    # Split text into lines for processing
    lines = [line.strip() for line in drawer_text.split('\n') if line.strip()]
    
    # Process line by line to find tab-separated label-value pairs
    for i, line in enumerate(lines):
        line_lower = line.lower()
        
        # Check if line contains a tab separator (label\tvalue format)
        if '\t' in line:
            parts = line.split('\t', 1)
            if len(parts) == 2:
                label = parts[0].strip().lower()
                value = parts[1].strip()
                
                if 'initial filing date' in label:
                    details["initial_filing_date"] = value
                elif label == 'status':
                    details["status"] = value
                elif 'entity type' in label:
                    details["entity_type"] = value
                elif 'principal address' in label:
                    details["principal_address"] = value
                    if i + 1 < len(lines) and not '\t' in lines[i + 1]:
                        details["principal_address"] += " " + lines[i + 1].strip()
                elif 'mailing address' in label:
                    details["mailing_address"] = value
                    if i + 1 < len(lines) and not '\t' in lines[i + 1]:
                        details["mailing_address"] += " " + lines[i + 1].strip()
                elif label == 'agent':
                    agent_type = value
                    if i + 1 < len(lines):
                        potential_name = lines[i + 1].strip()
                        if potential_name and '\t' not in potential_name:
                            details["agent"] = potential_name
        
        elif line_lower == 'agent' and not details["agent"]:
            agent_parts = []
            for j in range(i + 1, min(i + 6, len(lines))):
                next_line = lines[j].strip()
                if '\t' in next_line or next_line.lower() in ['view history', 'request access']:
                    break
                if next_line:
                    agent_parts.append(next_line)
            
            agent_name = None
            for k, part in enumerate(agent_parts):
                if part.lower() in ['individual', 'corporation', 'llc']:
                    if k + 1 < len(agent_parts):
                        agent_name = agent_parts[k + 1]
                        break
                elif not part.lower() in ['individual', 'corporation', 'llc'] and any(c.isalpha() for c in part):
                    agent_name = part
                    break
            
            if agent_name:
                details["agent"] = agent_name
    
    return details

async def ensure_page_alive(page: Page) -> bool:
    """Check if page is still alive and accessible"""
    try:
        await page.url  # Simple check - if page is closed, this will raise
        return True
    except:
        return False

async def search_llc_and_scrape_async(
    name_to_search: str,
    headless: bool = True,
    return_multiple: bool = False,
    max_results: int = 5,
    request_timeout: int = 30000
) -> Dict[str, Any]:
    """
    Async Railway-optimized search function with better resource management
    """
    result = {"query": name_to_search, "results": []}
    browser = None
    context = None
    page = None

    try:
        # Get Railway browser
        browser = await get_railway_browser()

        # Create new context and page for this request
        context = await browser.new_context(
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            viewport={'width': 1280, 'height': 720}  # Smaller viewport to save memory
        )
        page = await context.new_page()
        await page.set_default_timeout(request_timeout)  # Shorter timeout for Railway
        await page.set_default_navigation_timeout(request_timeout)  # Shorter timeout for Railway
        
        # Block unnecessary resources
        await page.route(
            "**/*",
            lambda route: route.abort()
            if route.request.resource_type in ["image", "stylesheet", "font", "media"]
            else route.continue_(),
        )
        
        url = "https://bizfileonline.sos.ca.gov/search/business"
        logger.info(f"🌐 Navigating to: {url}")

        max_retries = 2
        for attempt in range(max_retries):
            try:
                # Verify page is still alive before navigation
                if not await ensure_page_alive(page):
                    raise RuntimeError("Page has been closed before navigation")

                logger.info(f"🔄 Navigation attempt {attempt + 1}/{max_retries}")
                await page.goto(url, wait_until="domcontentloaded", timeout=request_timeout)
                logger.info("✅ Page loaded successfully")
                break

            except PlaywrightTimeout as e:
                logger.warning(f"⏰ Timeout on attempt {attempt + 1}: {e}")
                if attempt < max_retries - 1:
                    await asyncio.sleep(2)
                else:
                    raise RuntimeError(f"Failed to navigate after {max_retries} attempts: {e}")
                    
            except Exception as e:
                error_str = str(e).lower()
                if 'closed' in error_str or 'browser' in error_str or 'crashed' in error_str:
                    logger.warning(f"⚠️ Browser context lost, attempting restart...")
                    try:
                        if page:
                            await page.close()
                        if context:
                            await context.close()
                    except:
                        pass

                    # Restart browser
                    try:
                        await close_railway_browser()
                    except Exception:
                        pass

                    await asyncio.sleep(1)
                    browser = await get_railway_browser()
                    context = await browser.new_context(
                        user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        viewport={'width': 1280, 'height': 720}
                    )
                    page = await context.new_page()
                    await page.set_default_timeout(request_timeout)
                    await page.set_default_navigation_timeout(request_timeout)
                    await page.route(
                        "**/*",
                        lambda route: route.abort() if route.request.resource_type in ["image", "stylesheet", "font", "media"] else route.continue_(),
                    )
                else:
                    logger.warning(f"⚠️ Navigation error on attempt {attempt + 1}: {e}")

                if attempt < max_retries - 1:
                    await asyncio.sleep(1)
                else:
                    raise RuntimeError(f"Navigation failed: {e}")
        
        # Wait for search input
        search_input_selector = 'input[placeholder*="Search by name"]'
        logger.info(f"🔍 Looking for search input: {search_input_selector}")

        try:
            await page.wait_for_selector(search_input_selector, state='visible', timeout=15000)
            search_input = page.locator(search_input_selector).first
            logger.info("✅ Search input found")
        except PlaywrightTimeout as e:
            try:
                await page.screenshot(path="/tmp/debug_sos_search_failure.png", full_page=True)
            except:
                pass
            raise RuntimeError(f"Timeout waiting for search input: {e}")
        
        # Fill and submit
        logger.info(f"📝 Submitting search for: {name_to_search}")
        await search_input.fill(name_to_search)
        await search_input.press("Enter")
        
        # Wait for results
        results_container_selectors = [
            'div.search-results',
            '.search-results-container',
            '.results-container',
            '.div-table-row',
            '[data-testid="search-results"]',
            '.search-result',
            'table tbody tr',
            '.entity-list',
            'div[class*="result"]',
            'div[class*="table"]'
        ]

        results_found = False
        for selector in results_container_selectors:
            try:
                await page.wait_for_selector(selector, state='visible', timeout=5000)
                results_found = True
                break
            except PlaywrightTimeout:
                continue
        
        if not results_found:
            # Check for "no results found"
            no_results_selectors = [
                "text=/No results found/i",
                "text=/No entities found/i", 
                "text=/No matches/i",
                "text=/0 results/i",
                ".no-results",
                ".empty-results"
            ]
            
            for no_results_selector in no_results_selectors:
                try:
                    no_results_element = page.locator(no_results_selector)
                    if await no_results_element.is_visible(timeout=3000):
                        result["error"] = "No search results found for the given name."
                        return result
                except:
                    continue
            
            await asyncio.sleep(3)  # Brief wait before fallback

            # Fallback: check if there are many elements
            fallback_selectors = ['tr', 'div', 'li']
            for fb_selector in fallback_selectors:
                elements = await page.query_selector_all(fb_selector)
                if len(elements) > 10:
                    results_found = True
                    break

            if not results_found:
                raise RuntimeError("Search results container not found")
        
        # Find result rows
        row_selectors = [
            ".div-table-row",
            "tr",
            ".search-result-row", 
            ".result-row",
            "div[class*='row']",
            "li[class*='result']",
            ".entity-row"
        ]
        
        rows = []
        for row_selector in row_selectors:
            rows = await page.query_selector_all(row_selector)
            if rows:
                break
        
        if not rows:
            clickable_elements = await page.query_selector_all("div:has-text('LLC'), div:has-text('Inc'), div:has-text('Corp')")
            if clickable_elements:
                rows = clickable_elements
        
        if not rows:
            result["error"] = "No relevant search results found"
            return result
        
        # Process matches
        potential_matches = []
        clean_search_term = name_to_search.lower().strip()

        for r in rows:
            try:
                row_text = await r.inner_text()
                row_text = row_text.strip()
                if not row_text:
                    continue

                entity_name_match = re.match(r"^(.*?)\s*\(\d+\)$", row_text)
                if entity_name_match:
                    entity_name = entity_name_match.group(1).strip().lower()
                else:
                    entity_name = row_text.lower()

                score = 0
                if entity_name == clean_search_term:
                    score = 100
                elif clean_search_term in entity_name or entity_name in clean_search_term:
                    length_diff = abs(len(entity_name) - len(clean_search_term))
                    score = 90 - min(length_diff, 20)
                else:
                    search_words = {word.lower() for word in clean_search_term.split() if len(word) > 1}
                    row_words = {word.lower() for word in entity_name.split() if len(word) > 1}
                    common_words = search_words.intersection(row_words)
                    if search_words and common_words:
                        word_match_ratio = len(common_words) / len(search_words)
                        score = int(word_match_ratio * 80)

                if score > 20:
                    potential_matches.append({"element": r, "text": row_text, "score": score})
            except Exception as e:
                logger.warning(f"Error processing row: {e}")
                continue

        sorted_matches = sorted(potential_matches, key=lambda x: x["score"], reverse=True)

        if not sorted_matches:
            result["error"] = "No relevant search results found"
            return result

        # Process results
        results_to_process = sorted_matches[:max_results] if return_multiple else [sorted_matches[0]]
        
        for idx, match in enumerate(results_to_process):
            # Verify page is still alive
            if not await ensure_page_alive(page):
                logger.error("Page became invalid during result processing")
                break
            
            element, text, score = match["element"], match["text"], match["score"]
            
            # Close previous drawer if needed
            if idx > 0:
                try:
                    close_buttons = await page.query_selector_all("button[aria-label*='close'], .close-button, .drawer-close")
                    for btn in close_buttons:
                        try:
                            if await btn.is_visible():
                                await btn.click(timeout=1000)
                                break
                        except:
                            pass
                except:
                    pass
            
            # Click result
            try:
                interactive_cell = await element.query_selector(".div-table-cell.interactive")
                if interactive_cell:
                    await interactive_cell.click(timeout=5000)
                else:
                    await element.click(timeout=5000)
            except Exception as e:
                try:
                    box = await element.bounding_box()
                    if box:
                        await page.mouse.click(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                except:
                    logger.warning(f"Failed to click result {idx + 1}: {e}")
                    continue
            
            # Extract details
            entry = {
                "row_index": idx, 
                "row_text": text, 
                "score": score,
                "details": None, 
                "raw_drawer_text": None
            }

            try:
                detail_selectors = [
                    ".scrollable-drawer-wrapper",
                    ".inner-drawer",
                    ".details-list",
                    "aside",
                    ".detail-drawer",
                    ".drawer",
                    ".entity-detail",
                    "#detailDrawer",
                    ".right-drawer",
                    ".search-details"
                ]
                
                drawer_text = ""
                got = False
                
                for ds in detail_selectors:
                    try:
                        await page.wait_for_selector(ds, timeout=3000)
                        drawer = page.locator(ds).first
                        drawer_text = await drawer.inner_text(timeout=2000)

                        if len(drawer_text) < 100:
                            await page.wait_for_timeout(1000)
                            drawer_text = await drawer.inner_text(timeout=2000)

                        got = True
                        break
                    except PlaywrightTimeout:
                        continue
                
                if not got:
                    candidates = await page.query_selector_all("div")
                    best = None
                    best_area = 0
                    for c in candidates:
                        try:
                            box = await c.bounding_box()
                            if not box:
                                continue
                            if box["x"] > page.viewport_size["width"] / 2:
                                area = box["width"] * box["height"]
                                if area > best_area:
                                    best_area = area
                                    best = c
                        except:
                            continue
                    if best:
                        drawer_text = await best.inner_text()

                entry["raw_drawer_text"] = drawer_text
                entry["details"] = extract_details_from_drawer(drawer_text or "")
            except Exception as e:
                logger.warning(f"Error extracting details: {e}")
                entry["error"] = str(e)

            result["results"].append(entry)

        return result
    
    except Exception as e:
        logger.error(f"❌ Railway async scraping error: {e}")
        result["error"] = f"Failed to search for '{name_to_search}': {str(e)}"
        return result
    
    finally:
        # Cleanup: close context and page
        try:
            if page:
                await page.close()
        except:
            pass
        
        try:
            if context:
                await context.close()
        except:
            pass
        
        # Note: We don't close the browser here as it's shared across requests
