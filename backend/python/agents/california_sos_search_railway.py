# sos_search.py - Railway Optimized Version
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout, Page
import re
import time
import json
from typing import Optional, Dict, Any, List
import logging
import threading
from queue import Queue, Empty
import os

# Configure logging for Railway
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Railway-specific browser pool with enhanced error handling
class RailwayBrowserPool:
    """Railway-optimized browser pool with enhanced error handling"""
    
    def __init__(self, pool_size: int = 1):
        self.pool_size = pool_size
        self.pool: Queue = Queue(maxsize=pool_size)
        self.lock = threading.Lock()
        self.playwright = None
        self.browsers = []
        self.is_initialized = False
        
    def initialize(self):
        """Initialize the browser pool with Railway-specific settings"""
        if self.is_initialized:
            return
            
        try:
            logger.info("🚀 Initializing Railway Browser Pool...")
            self.playwright = sync_playwright().__enter__()
            self.is_initialized = True
            logger.info("✅ Playwright started successfully on Railway")
        except Exception as e:
            logger.error(f"❌ Failed to start Playwright on Railway: {e}")
            self.is_initialized = False
            raise
    
    def create_browser(self):
        """Create a new browser instance optimized for Railway"""
        if not self.is_initialized:
            self.initialize()
        
        try:
            # Railway-optimized browser arguments
            browser_args = [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu',
                '--disable-web-security',
                '--disable-extensions',
                '--disable-plugins',
                '--no-first-run',
                '--no-zygote',
                '--single-process',
                '--disable-images',
                '--disable-extensions',
                '--disable-default-apps',
                '--disable-background-timer-throttling',
                '--disable-backgrounding-occluded-windows',
                '--disable-renderer-backgrounding',
                '--disable-features=TranslateUI',
                '--disable-ipc-flooding-protection',
                '--memory-pressure-off',
                '--max_old_space_size=4096',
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
            
            browser = self.playwright.chromium.launch(
                headless=True,
                args=browser_args
            )
            logger.info("✅ Browser instance created successfully on Railway")
            return browser
        except Exception as e:
            logger.error(f"❌ Failed to create browser on Railway: {e}")
            raise
    
    def get_browser(self):
        """Get a browser from the pool or create a new one"""
        try:
            browser = self.pool.get_nowait()
            logger.info("✅ Retrieved browser from pool")
            return browser
        except Empty:
            logger.info("📦 Pool empty, creating new browser")
            return self.create_browser()
    
    def return_browser(self, browser):
        """Return a browser to the pool"""
        try:
            self.pool.put_nowait(browser)
            logger.info("✅ Browser returned to pool")
        except:
            logger.warning("⚠️ Pool full, closing browser")
            try:
                browser.close()
            except:
                pass
    
    def close_all(self):
        """Close all browsers in the pool"""
        logger.info("🔄 Closing Railway Browser Pool...")
        while True:
            try:
                browser = self.pool.get_nowait()
                try:
                    browser.close()
                except:
                    pass
            except Empty:
                break
        
        if self.playwright:
            try:
                self.playwright.__exit__(None, None, None)
                logger.info("✅ Playwright closed successfully")
            except:
                pass
        self.is_initialized = False

# Global browser pool instance
_railway_browser_pool: Optional[RailwayBrowserPool] = None

def get_railway_browser_pool() -> RailwayBrowserPool:
    """Get or initialize the global Railway browser pool"""
    global _railway_browser_pool
    if _railway_browser_pool is None:
        _railway_browser_pool = RailwayBrowserPool(pool_size=1)
        _railway_browser_pool.initialize()
    return _railway_browser_pool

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

def ensure_page_alive(page: Page) -> bool:
    """Check if page is still alive and accessible"""
    try:
        page.url  # Simple check - if page is closed, this will raise
        return True
    except:
        return False

def search_llc_and_scrape_railway(
    name_to_search: str, 
    headless: bool = True, 
    return_multiple: bool = False, 
    max_results: int = 5,
    page: Optional[Page] = None,
    use_browser_pool: bool = True
) -> Dict[str, Any]:
    """
    Railway-optimized search function with enhanced error handling
    """
    result = {"query": name_to_search, "results": []}
    browser = None
    context = None
    new_page = None
    
    try:
        def perform_scrape(scrape_page: Page) -> Dict[str, Any]:
            """Inner function to perform the scraping logic"""
            
            # Verify page is alive
            if not ensure_page_alive(scrape_page):
                raise RuntimeError("Page has been closed or is inaccessible")
            
            # Block unnecessary resources
            scrape_page.route(
                "**/*",
                lambda route: route.abort()
                if route.request.resource_type in ["image", "stylesheet", "font", "media"]
                else route.continue_(),
            )
            
            url = "https://bizfileonline.sos.ca.gov/search/business"
            logger.info(f"🌐 Navigating to: {url}")
            
            max_retries = 3
            for attempt in range(max_retries):
                try:
                    # Verify page is still alive before navigation
                    if not ensure_page_alive(scrape_page):
                        raise RuntimeError("Page has been closed before navigation")
                    
                    logger.info(f"🔄 Navigation attempt {attempt + 1}/{max_retries}")
                    scrape_page.goto(url, wait_until="load", timeout=60000)  # Increased timeout for Railway
                    logger.info("✅ Page loaded successfully")
                    break
                    
                except PlaywrightTimeout as e:
                    logger.warning(f"⏰ Timeout on attempt {attempt + 1}: {e}")
                    if attempt < max_retries - 1:
                        time.sleep(5)  # Longer wait for Railway
                    else:
                        raise RuntimeError(f"Failed to navigate after {max_retries} attempts: {e}")
                        
                except Exception as e:
                    if "closed" in str(e).lower() or "browser" in str(e).lower():
                        raise RuntimeError(f"Browser/Page was closed: {e}")
                    logger.warning(f"⚠️ Navigation error on attempt {attempt + 1}: {e}")
                    if attempt < max_retries - 1:
                        time.sleep(5)
                    else:
                        raise RuntimeError(f"Navigation failed: {e}")
            
            # Wait for search input
            search_input_selector = 'input[placeholder*="Search by name"]'
            logger.info(f"🔍 Looking for search input: {search_input_selector}")
            
            try:
                scrape_page.wait_for_selector(search_input_selector, state='visible', timeout=20000)  # Increased timeout
                search_input = scrape_page.locator(search_input_selector).first
                logger.info("✅ Search input found")
            except PlaywrightTimeout as e:
                try:
                    scrape_page.screenshot(path="/tmp/debug_sos_search_failure.png", full_page=True)
                except:
                    pass
                raise RuntimeError(f"Timeout waiting for search input: {e}")
            
            # Fill and submit
            logger.info(f"📝 Submitting search for: {name_to_search}")
            search_input.fill(name_to_search)
            search_input.press("Enter")
            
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
                    scrape_page.wait_for_selector(selector, state='visible', timeout=8000)  # Increased timeout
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
                        no_results_element = scrape_page.locator(no_results_selector)
                        if no_results_element.is_visible(timeout=3000):
                            result["error"] = "No search results found for the given name."
                            return result
                    except:
                        continue
                
                # Try screenshot and wait
                try:
                    scrape_page.screenshot(path="/tmp/debug_sos_no_results.png", full_page=True)
                except:
                    pass
                
                time.sleep(8)  # Longer wait for Railway
                
                # Fallback: check if there are many elements
                fallback_selectors = ['tr', 'div', 'li']
                for fb_selector in fallback_selectors:
                    elements = scrape_page.query_selector_all(fb_selector)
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
                rows = scrape_page.query_selector_all(row_selector)
                if rows:
                    break
            
            if not rows:
                clickable_elements = scrape_page.query_selector_all("div:has-text('LLC'), div:has-text('Inc'), div:has-text('Corp')")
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
                    row_text = r.inner_text().strip()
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
                if not ensure_page_alive(scrape_page):
                    logger.error("Page became invalid during result processing")
                    break
                
                element, text, score = match["element"], match["text"], match["score"]
                
                # Close previous drawer if needed
                if idx > 0:
                    try:
                        close_buttons = scrape_page.query_selector_all("button[aria-label*='close'], .close-button, .drawer-close")
                        for btn in close_buttons:
                            try:
                                if btn.is_visible():
                                    btn.click(timeout=1000)
                                    break
                            except:
                                pass
                    except:
                        pass
                
                # Click result
                try:
                    interactive_cell = element.query_selector(".div-table-cell.interactive")
                    if interactive_cell:
                        interactive_cell.click(timeout=5000)  # Increased timeout
                    else:
                        element.click(timeout=5000)
                except Exception as e:
                    try:
                        box = element.bounding_box()
                        if box:
                            scrape_page.mouse.click(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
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
                            scrape_page.wait_for_selector(ds, timeout=5000)  # Increased timeout
                            drawer = scrape_page.locator(ds).first
                            drawer_text = drawer.inner_text(timeout=3000)  # Increased timeout
                            
                            if len(drawer_text) < 100:
                                scrape_page.wait_for_timeout(2000)  # Increased wait
                                drawer_text = drawer.inner_text(timeout=3000)
                            
                            got = True
                            break
                        except PlaywrightTimeout:
                            continue
                    
                    if not got:
                        candidates = scrape_page.query_selector_all("div")
                        best = None
                        best_area = 0
                        for c in candidates:
                            try:
                                box = c.bounding_box()
                                if not box:
                                    continue
                                if box["x"] > scrape_page.viewport_size["width"] / 2:
                                    area = box["width"] * box["height"]
                                    if area > best_area:
                                        best_area = area
                                        best = c
                            except:
                                continue
                        if best:
                            drawer_text = best.inner_text()

                    entry["raw_drawer_text"] = drawer_text
                    entry["details"] = extract_details_from_drawer(drawer_text or "")
                except Exception as e:
                    logger.warning(f"Error extracting details: {e}")
                    entry["error"] = str(e)

                result["results"].append(entry)

            return result
        
        # Use provided page or create new one
        if page:
            logger.info("Using provided page")
            perform_scrape(page)
        else:
            # Get browser from Railway pool or create one
            pool = get_railway_browser_pool() if use_browser_pool else None
            
            if pool:
                browser = pool.get_browser()
            else:
                from playwright.sync_api import sync_playwright as sp
                p = sp()
                browser = p.chromium.launch(
                    headless=True,
                    args=[
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-accelerated-2d-canvas',
                        '--disable-gpu',
                        '--disable-web-security',
                        '--disable-extensions',
                        '--disable-plugins',
                        '--no-first-run',
                        '--no-zygote',
                        '--single-process',
                        '--disable-images',
                    ]
                )
            
            try:
                context = browser.new_context(
                    user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    viewport={'width': 1920, 'height': 1080}
                )
                new_page = context.new_page()
                new_page.set_default_timeout(60000)  # Increased timeout for Railway
                new_page.set_default_navigation_timeout(80000)  # Increased timeout for Railway
                
                perform_scrape(new_page)
                
            finally:
                # Cleanup: close context and page
                try:
                    if new_page:
                        new_page.close()
                except:
                    pass
                
                try:
                    if context:
                        context.close()
                except:
                    pass
                
                # Return browser to pool or close it
                if pool and browser:
                    pool.return_browser(browser)
                elif browser:
                    try:
                        browser.close()
                    except:
                        pass
    
    except Exception as e:
        logger.error(f"❌ Railway scraping error: {e}")
        result["error"] = f"Failed to search for '{name_to_search}': {str(e)}"
        
        # Emergency cleanup
        try:
            if new_page:
                new_page.close()
        except:
            pass
        try:
            if context:
                context.close()
        except:
            pass
        try:
            if browser and not (use_browser_pool and get_railway_browser_pool()):
                browser.close()
        except:
            pass
    
    return result

# Alias for backward compatibility
search_llc_and_scrape = search_llc_and_scrape_railway
