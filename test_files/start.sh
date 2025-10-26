#!/bin/bash

echo "🚀 Starting EMS Backend..."
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "❌ .env file not found!"
    echo "Please create .env file with DATABASE_URL"
    exit 1
fi

# Check if Prisma Client is generated
if [ ! -d "node_modules/.prisma" ]; then
    echo "🔧 Generating Prisma Client..."
    npx prisma generate
fi

echo "✅ Starting development server..."
echo "   API: http://localhost:3001"
echo "   Swagger: http://localhost:3001/api"
echo ""

npm run start:dev
