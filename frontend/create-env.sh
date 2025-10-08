#!/bin/bash

# Create environment file for Next.js frontend
echo "Creating .env.local file..."

cat > .env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:8000
EOF

echo "✅ Created .env.local with API URL: http://localhost:8000"
echo "You can now start the frontend with: npm run dev"
