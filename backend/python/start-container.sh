#!/bin/bash
# Container startup script for Restaurant Finder Backend
# This script is for containerized environments (Docker, Railway, Render, etc.)
# For local development, use start.sh in the project root

set -e  # Exit on error

echo "🚀 Starting Restaurant Finder API (Container)"
echo "=============================================="

# Check if we're in the right directory
if [ ! -f "api/main.py" ]; then
    echo "ERROR: api/main.py not found. Are we in the backend/python directory?"
    exit 1
fi

# Navigate to API directory
cd api

# Get port from environment or default to 8000
PORT=${PORT:-8000}

echo "✅ Starting FastAPI on port $PORT..."
echo "📚 API Docs will be available at http://0.0.0.0:$PORT/docs"

# Start uvicorn
exec uvicorn main:app --host 0.0.0.0 --port $PORT

