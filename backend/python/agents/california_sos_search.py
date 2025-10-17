# sos_search.py
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
import re
import time
import json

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
                    # Principal address might span multiple lines
                    details["principal_address"] = value
                    # Check if next line is continuation of address
                    if i + 1 < len(lines) and not '\t' in lines[i + 1]:
                        details["principal_address"] += " " + lines[i + 1].strip()
                elif 'mailing address' in label:
                    # Mailing address might span multiple lines
                    details["mailing_address"] = value
                    # Check if next line is continuation of address
                    if i + 1 < len(lines) and not '\t' in lines[i + 1]:
                        details["mailing_address"] += " " + lines[i + 1].strip()
                elif label == 'agent':
                    # Agent field has tab-separated type, look for name in next line
                    agent_type = value  # "Individual", "Corporation", etc.
                    if i + 1 < len(lines):
                        potential_name = lines[i + 1].strip()
                        # Check if next line looks like a name (not another tab-separated field)
                        if potential_name and '\t' not in potential_name:
                            details["agent"] = potential_name
        
        # Handle Agent separately as it might not have a tab
        elif line_lower == 'agent' and not details["agent"]:
            # Look for the agent type and name in subsequent lines
            agent_parts = []
            for j in range(i + 1, min(i + 6, len(lines))):  # Look a bit further
                next_line = lines[j].strip()
                # Stop if we hit another tab-separated field or certain keywords
                if '\t' in next_line or next_line.lower() in ['view history', 'request access']:
                    break
                if next_line:  # Include non-empty lines
                    agent_parts.append(next_line)
            
            # Find the actual agent name (usually after "Individual" or similar)
            agent_name = None
            for k, part in enumerate(agent_parts):
                if part.lower() in ['individual', 'corporation', 'llc']:
                    # The name should be in the next part
                    if k + 1 < len(agent_parts):
                        agent_name = agent_parts[k + 1]
                        break
                elif not part.lower() in ['individual', 'corporation', 'llc'] and any(c.isalpha() for c in part):
                    # This looks like a name (contains letters)
                    agent_name = part
                    break
            
            if agent_name:
                details["agent"] = agent_name
    
    return details

def search_llc_and_scrape(name_to_search, headless=True, return_multiple=False, max_results=5, page=None):
    """
    Searches for a business on the California SOS website and scrapes its details.

    Args:
        name_to_search (str): The name of the business to search for.
        headless (bool): Whether to run the browser in headless mode.
        return_multiple (bool): Whether to return multiple results if found.
        max_results (int): The maximum number of results to return.
        page (playwright.sync_api.Page, optional): An existing Playwright page to reuse.
                                                   If None, a new browser and page will be created.

    Returns:
        dict: A dictionary containing the search results or an error message.
    """
    result = {"query": name_to_search, "results": []}

    # Helper function to perform the scraping logic on a given page
    def perform_scrape(page):
        # Block unnecessary resources to speed up page loads dramatically
        page.route(
            "**/*",
            lambda route: route.abort()
            if route.request.resource_type in ["image", "stylesheet", "font", "media"]
            else route.continue_(),
        )

        url = "https://bizfileonline.sos.ca.gov/search/business"
        print(f"Navigating to: {url}")
        
        max_retries = 3
        retry_count = 0
        last_error = None
        
        while retry_count < max_retries:
            try:
                print(f"Navigation attempt {retry_count + 1}/{max_retries}")
                # Try with load event (more forgiving than domcontentloaded)
                page.goto(url, wait_until="load", timeout=45000)
                print("Page loaded successfully")
                break
            except PlaywrightTimeout as e:
                retry_count += 1
                last_error = e
                print(f"Timeout on attempt {retry_count}: {e}")
                if retry_count < max_retries:
                    print(f"Retrying in 2 seconds... ({retry_count}/{max_retries})")
                    time.sleep(2)
            except Exception as e:
                retry_count += 1
                last_error = e
                print(f"Navigation error on attempt {retry_count}: {e}")
                if retry_count < max_retries:
                    print(f"Retrying in 2 seconds... ({retry_count}/{max_retries})")
                    time.sleep(2)
                else:
                    break
        
        if retry_count >= max_retries and last_error:
            print(f"Failed to navigate after {max_retries} attempts")
            result["error"] = f"Failed to navigate to California SOS website: {last_error}"
            return result

        # The page uses dynamic components, so we need to wait for the specific input to be ready.
        search_input_selector = 'input[placeholder*="Search by name"]'
        print(f"Looking for search input with selector: {search_input_selector}")
        try:
            # Wait for the element to be visible and enabled on the page.
            page.wait_for_selector(search_input_selector, state='visible', timeout=15000)
            search_input = page.locator(search_input_selector).first
            print("Search input found successfully")

        except PlaywrightTimeout as e:
            # Take a screenshot for debugging if the primary method fails
            try:
                page.screenshot(path="debug_sos_search_failure.png", full_page=True)
            except Exception as e:
                print(f"Failed to take screenshot: {e}")
            raise RuntimeError(
                f"Timeout exceeded while waiting for the search input '{search_input_selector}'. "
                f"Page might have changed. A screenshot 'debug_sos_search_failure.png' was attempted. Error: {e}"
            )

        # fill and submit
        print(f"Filling search input with: {name_to_search}")
        search_input.fill(name_to_search)
        
        # Pressing Enter is the most reliable submission method here.
        print("Pressing Enter to submit search")
        search_input.press("Enter")
        
        # Wait for results to appear. Try multiple possible selectors for the results container.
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
                page.wait_for_selector(selector, state='visible', timeout=5000)
                results_found = True
                break
            except PlaywrightTimeout:
                continue
        
        if not results_found:
            # Check for "no results found" message with multiple possible texts
            no_results_selectors = [
                "text=/No results found/i",
                "text=/No entities found/i", 
                "text=/No matches/i",
                "text=/0 results/i",
                ".no-results",
                ".empty-results"
            ]
            
            no_results_found = False
            for no_results_selector in no_results_selectors:
                try:
                    no_results_element = page.locator(no_results_selector)
                    if no_results_element.is_visible(timeout=2000):
                        no_results_found = True
                        # browser.close() # REMOVED for reuse
                        result["error"] = "No search results found for the given name."
                        return result
                except:
                    continue
            
            if not no_results_found:
                # Take a screenshot and try to get page content for debugging
                try:
                    page.screenshot(path="debug_sos_no_results.png", full_page=True)
                    page_content = page.content()
                    with open("debug_page_content.html", "w", encoding="utf-8") as f:
                        f.write(page_content)
                except Exception as e:
                    print(f"Failed to save debug files: {e}")
                
                # Wait a bit longer in case page is still loading
                time.sleep(5)
                
                # Try finding any table rows or divs that might contain results
                fallback_selectors = ['tr', 'div', 'li']
                for fb_selector in fallback_selectors:
                    elements = page.query_selector_all(fb_selector)
                    if len(elements) > 10:  # If there are many elements, might contain results
                        results_found = True
                        break
                
                if not results_found:
                    raise RuntimeError(
                        f"Search failed: Search submitted, but neither a results container nor a 'no results' message appeared. "
                        f"Tried selectors: {results_container_selectors}. Debug files saved."
                    )

        # New logic: Find the BEST match from the results, not just the first one.
        # Try multiple selectors for finding result rows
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
            rows = page.query_selector_all(row_selector)
            if rows:
                break
        
        if not rows:
            # Fallback: look for any clickable elements that might be results
            clickable_elements = page.query_selector_all("div:has-text('LLC'), div:has-text('Inc'), div:has-text('Corp')")
            if clickable_elements:
                rows = clickable_elements
        
        potential_matches = []
        all_rows_texts = []
        clean_search_term = name_to_search.lower().strip()

        for r in rows:
            row_text = r.inner_text().strip()
            if not row_text:
                continue
            all_rows_texts.append(row_text)

            # Extract just the entity name from the row, which is typically before the file number.
            # e.g., "Yi Cha LLC (202251219339)" -> "yi cha llc"
            entity_name_match = re.match(r"^(.*?)\s*\(\d+\)$", row_text)
            if entity_name_match:
                entity_name = entity_name_match.group(1).strip().lower()
            else:
                entity_name = row_text.lower() # Fallback if format is unexpected

            score = 0
            # 1. Highest score for an exact match (case insensitive)
            if entity_name == clean_search_term:
                score = 100
            # 2. High score if search term contains all words from entity name or vice versa
            elif clean_search_term in entity_name or entity_name in clean_search_term:
                # Bonus for closer match lengths
                length_diff = abs(len(entity_name) - len(clean_search_term))
                score = 90 - min(length_diff, 20)  # Cap penalty at 20 points
            # 3. Word-by-word matching for partial matches
            else:
                search_words = {word.lower() for word in clean_search_term.split() if len(word) > 1}
                row_words = {word.lower() for word in entity_name.split() if len(word) > 1}
                common_words = search_words.intersection(row_words)
                if search_words and common_words:
                    # Score based on what percentage of search words are found
                    word_match_ratio = len(common_words) / len(search_words)
                    score = int(word_match_ratio * 80)  # Max 80 points for word matching

            # Optional debug print for matching (uncomment for debugging)
            # if score > 0:
            #     print(f"  Potential match: '{entity_name}' vs '{clean_search_term}' (score: {score})")

            if score > 20: # Use a lower threshold to be more inclusive
                potential_matches.append({"element": r, "text": row_text, "score": score})

        # Sort by score to get the best match at the top
        sorted_matches = sorted(potential_matches, key=lambda x: x["score"], reverse=True)

        # Debug: show all found rows if no matches
        if not sorted_matches and all_rows_texts:
            print(f"No suitable matches found for '{name_to_search}'. All {len(all_rows_texts)} rows found:")
            for i, row_text in enumerate(all_rows_texts[:5]):  # Show first 5
                print(f"  {i+1}: {row_text[:100]}...")
            if len(all_rows_texts) > 5:
                print(f"  ... and {len(all_rows_texts) - 5} more rows")

        if not sorted_matches:
            # browser.close() # REMOVED for reuse
            result["error"] = "No relevant search results found"
            return result

        # Determine how many results to process
        results_to_process = sorted_matches[:max_results] if return_multiple else [sorted_matches[0]]
        
        for idx, match in enumerate(results_to_process):
            element, text, score = match["element"], match["text"], match["score"]
            
            # Close any open drawer first
            if idx > 0:
                # Try to close previous drawer
                try:
                    close_buttons = page.query_selector_all("button[aria-label*='close'], .close-button, .drawer-close")
                    for btn in close_buttons:
                        if btn.is_visible():
                            btn.click(timeout=1000)
                            # page.wait_for_timeout(1000) # Replaced sleep with Playwright's own wait
                            break
                except:
                    pass
            
            # Click on the result to open the drawer
            try:
                # Try clicking the first interactive cell in the row
                interactive_cell = element.query_selector(".div-table-cell.interactive")
                if interactive_cell:
                    interactive_cell.click(timeout=3000)
                else:
                    # Fallback to clicking the row itself
                    element.click(timeout=3000)
                
                # Wait for drawer animation - REMOVED for speed, rely on selector waits
                # time.sleep(2)
                
            except Exception as e:
                try:
                    # fallback: click centre of bounding box
                    box = element.bounding_box()
                    if box:
                        page.mouse.click(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                        # time.sleep(2) # REMOVED for speed
                    else:
                        element.click(timeout=3000)
                        # time.sleep(2) # REMOVED for speed
                except Exception as e2:
                    print(f"Failed to click on result {idx + 1}: {e2}")
                    continue  # Skip this result
        
            # Process the result
            entry = {
                "row_index": idx, 
                "row_text": text, 
                "score": score,
                "details": None, 
                "raw_drawer_text": None
            }

            # wait for the drawer or a detail region to appear
            drawer_text = ""
            try:
                # Wait a bit longer for the drawer to fully load - REMOVED for speed
                # time.sleep(3)
                
                # Based on your screenshot, look for the scrollable drawer wrapper
                detail_selectors = [
                    ".scrollable-drawer-wrapper",  # from your screenshot
                    ".inner-drawer",               # from your screenshot  
                    ".details-list",               # table class from screenshot
                    "aside",                       # maybe it is an <aside>
                    ".detail-drawer",              # generic class
                    ".drawer",                     # generic
                    ".entity-detail",              # guess
                    "#detailDrawer",               # id guess
                    ".right-drawer",               # guess
                    ".search-details"              # guess
                ]
                got = False
                for ds in detail_selectors:
                    try:
                        page.wait_for_selector(ds, timeout=3000)
                        drawer = page.locator(ds).first
                        drawer_text = drawer.inner_text(timeout=2000)
                        
                        # If drawer text is too short, it might not be fully loaded, wait a bit
                        if len(drawer_text) < 100:
                            page.wait_for_timeout(1500) # Dynamic wait instead of sleep
                            drawer_text = drawer.inner_text(timeout=2000)
                        
                        got = True
                        break
                    except PlaywrightTimeout:
                        continue
                
                if not got:
                    # fallback: grab any visible panel on the right by bounding box area
                    # collect all divs and pick the one with largest bounding box on right half of screen
                    candidates = page.query_selector_all("div")
                    best = None
                    best_area = 0
                    for c in candidates:
                        try:
                            box = c.bounding_box()
                            if not box:
                                continue
                            # prefer elements in right half of page
                            if box["x"] > page.viewport_size["width"] / 2:
                                area = box["width"] * box["height"]
                                if area > best_area:
                                    best_area = area
                                    best = c
                        except Exception:
                            continue
                    if best:
                        drawer_text = best.inner_text()

                entry["raw_drawer_text"] = drawer_text
                entry["details"] = extract_details_from_drawer(drawer_text or "")
            except Exception as e:
                entry["error"] = str(e)

            result["results"].append(entry)

            # small polite delay before next click - REMOVED for speed
            # time.sleep(0.5)

    # If a page object is provided, use it. Otherwise, create a new browser context.
    if page:
        perform_scrape(page)
    else:
        with sync_playwright() as p:
            # Build args list with proper conditional handling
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
            ]
            
            # Add headless-specific args
            if headless:
                browser_args.extend([
                    '--single-process',
                    '--disable-images',
                ])
            
            browser = p.chromium.launch(
                headless=headless,
                args=browser_args
            )
            context = browser.new_context(
                user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                viewport={'width': 1920, 'height': 1080}
            )
            page = context.new_page()
            
            # Set default timeouts
            page.set_default_timeout(30000)
            page.set_default_navigation_timeout(40000)
            
            perform_scrape(page)
            
            browser.close()

    return result


def quick_test_search(name, debug=False):
    """Quick test function for debugging"""
    try:
        result = search_llc_and_scrape(name, headless=not debug)
        if "error" in result:
            print(f"Error: {result['error']}")
            return None
        else:
            if result.get("results"):
                return result["results"][0]  # Return first result
            else:
                print("No results found")
                return None
    except Exception as e:
        print(f"Exception occurred: {e}")
        return None


def debug_search(business_name, headless=False):
    """Simple function to debug a specific business search"""
    print(f"=== Debug Search for: {business_name} ===")
    result = search_llc_and_scrape(business_name, headless=headless, return_multiple=True, max_results=3)
    
    if "error" in result:
        print(f"Error: {result['error']}")
        return None
    
    print(f"Found {len(result.get('results', []))} results:")
    for i, res in enumerate(result.get('results', [])):
        print(f"\nResult {i+1} (Score: {res.get('score', 'N/A')}):")
        print(f"Row Text: {res.get('row_text', 'N/A')}")
        details = res.get('details', {})
        if details:
            for key, value in details.items():
                if value:
                    print(f"  {key}: {value}")
    return result

if __name__ == "__main__":
    # To debug a specific business, uncomment and modify this line:
    # debug_search("your business name here", headless=False)
    
    # example usage:
    name = "tavlin llc"   # programmatic param: change as needed
    
    # Test with single result (default)
    print("=== Testing with single result ===")
    out = search_llc_and_scrape(name, headless=False)  # Set to False for debugging
    
    # Print formatted results
    print(f"Search Results for: {name}")
    print("=" * 50)
    
    if "error" in out:
        print(f"Error: {out['error']}")
    else:
        for i, result in enumerate(out.get("results", [])):
            print(f"\nResult {i + 1}:")
            print(f"Row Text: {result.get('row_text', 'N/A')}")
            if 'score' in result:
                print(f"Match Score: {result['score']}")
            
            details = result.get('details', {})
            if details:
                print("Details:")
                for key, value in details.items():
                    if value:
                        formatted_key = key.replace('_', ' ').title()
                        print(f"  {formatted_key}: {value}")
            
            if result.get('error'):
                print(f"  Error: {result['error']}")
            
            print("-" * 30)
    
    # Test with multiple results
    print("\n\n=== Testing with multiple results ===")
    print("Waiting 3 seconds before second search...")
    time.sleep(3)
    out_multiple = search_llc_and_scrape(name, headless=False, return_multiple=True, max_results=3)
    
    if "error" in out_multiple:
        print(f"Error: {out_multiple['error']}")
    else:
        print(f"Found {len(out_multiple.get('results', []))} results:")
        for i, result in enumerate(out_multiple.get("results", [])):
            print(f"\nResult {i + 1} (Score: {result.get('score', 'N/A')}):")
            print(f"Row Text: {result.get('row_text', 'N/A')}")
            print("-" * 20)
