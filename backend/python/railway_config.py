# Railway Playwright Configuration
# Optimize for 2vCPU / 1GB memory constraints

RAILWAY_CONFIG = {
    # Browser settings
    "browser": {
        "headless": True,
        "args": [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",  # Critical for limited RAM
            "--disable-gpu",
            "--disable-extensions",
            "--no-zygote",
            "--disable-background-networking",
            "--disable-default-apps",
            "--disable-sync",
            "--hide-scrollbars",
            "--mute-audio",
            "--disable-translate",
            "--no-default-browser-check",
            "--no-pings",
            "--no-first-run",
            "--single-process=false",  # Use separate processes
        ]
    },

    # Timeout settings (in milliseconds)
    "timeouts": {
        "page_default": 30000,           # 30s default timeout
        "navigation": 30000,             # 30s navigation timeout
        "wait_for_selector": 5000,       # 5s selector wait
        "drawer_extraction": 3000,       # 3s drawer wait
        "request": 30000,                # 30s total request timeout
    },

    # Resource limits
    "resources": {
        "max_concurrent_contexts": 2,    # Limit concurrent contexts on 2vCPU
        "max_pages_per_context": 1,      # One page per context
        "cleanup_interval": 60,          # Cleanup every 60 seconds
    },

    # Memory management
    "memory": {
        "viewport_width": 1280,
        "viewport_height": 720,
        "disable_images": True,
        "disable_stylesheets": True,
        "disable_fonts": True,
        "disable_media": True,
    },

    # Retry settings
    "retry": {
        "max_attempts": 2,
        "wait_between_attempts": 1000,   # 1 second
    }
}

def get_railway_config():
    """Get Railway configuration with environment overrides"""
    import os
    config = dict(RAILWAY_CONFIG)

    # Override timeout if env var set
    if os.getenv("PLAYWRIGHT_TIMEOUT"):
        timeout = int(os.getenv("PLAYWRIGHT_TIMEOUT"))
        config["timeouts"]["page_default"] = timeout
        config["timeouts"]["navigation"] = timeout

    return config
