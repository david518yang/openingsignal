#!/bin/bash

# Restaurant Finder Startup Script
echo "🚀 Starting Restaurant Finder Application"
echo "========================================"

# Check if virtual environment exists
if [ ! -d "backend/python/venv" ]; then
    echo "❌ Virtual environment not found. Please set up the backend first:"
    echo "   cd backend/python && python -m venv venv && source venv/bin/activate && pip install -r requirements.txt"
    exit 1
fi

# Check if frontend dependencies are installed
if [ ! -d "frontend/node_modules" ]; then
    echo "❌ Frontend dependencies not found. Please install them first:"
    echo "   cd frontend && npm install"
    exit 1
fi

# Function to start backend
start_backend() {
    echo "🐍 Starting FastAPI Backend..."
    cd backend/python
    source venv/bin/activate
    cd api
    python main.py &
    BACKEND_PID=$!
    echo "Backend started with PID: $BACKEND_PID"
    cd ../../..
}

# Function to start frontend
start_frontend() {
    echo "⚛️  Starting Next.js Frontend..."
    cd frontend
    npm run dev &
    FRONTEND_PID=$!
    echo "Frontend started with PID: $FRONTEND_PID"
    cd ..
}

# Start both services
start_backend
sleep 3  # Give backend time to start
start_frontend

echo ""
echo "✅ Both services are starting up!"
echo "🌐 Frontend: http://localhost:3000"
echo "🔧 Backend API: http://localhost:8000"
echo "📚 API Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both services"

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Stopping services..."
    if [ ! -z "$BACKEND_PID" ]; then
        kill $BACKEND_PID 2>/dev/null
        echo "Backend stopped"
    fi
    if [ ! -z "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID 2>/dev/null
        echo "Frontend stopped"
    fi
    exit 0
}

# Set up signal handlers
trap cleanup SIGINT SIGTERM

# Wait for background processes
wait
