#!/bin/sh
set -e

DB_HOST=${POSTGRES_HOST:-db}
DB_PORT=${POSTGRES_PORT:-5432}

echo "Waiting for database at $DB_HOST:$DB_PORT..."
until nc -z $DB_HOST $DB_PORT; do
  sleep 1
done

echo "Running Prisma migrate deploy..."
npx prisma migrate deploy

echo "Starting NestJS..."
node dist/main.js

