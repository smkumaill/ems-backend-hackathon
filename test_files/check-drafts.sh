#!/bin/bash

echo "Checking for draft emails in database..."
echo ""

# Read database URL from .env
if [ -f .env ]; then
  source .env
fi

# Query for draft emails
psql "$DATABASE_URL" -c "SELECT id, recipientEmail, subject, status, metadata->>'isAiGenerated' as ai_generated, createdAt FROM emails WHERE status = 'draft' ORDER BY createdAt DESC LIMIT 10;"

echo ""
echo "Total draft count:"
psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM emails WHERE status = 'draft';"
