#!/usr/bin/env bash
# Sync data to LOCAL D1 database (idempotent)
# Usage: ./scripts/pipeline/sync-local.sh [season] [data_dir]
set -e

SEASON="${1:-}"
DATA_DIR="${2:-data}"
DB="noskrien-ziemu"

echo "=== Sync to LOCAL D1 ==="
echo ""

if [ -n "$SEASON" ]; then
  if [[ ! $SEASON =~ ^[0-9]{4}-[0-9]{4}$ ]]; then
    echo "❌ Season must be YYYY-YYYY (e.g. 2025-2026)"
    exit 1
  fi
  if [ ! -d "$DATA_DIR/$SEASON" ]; then
    echo "❌ Season directory not found: $DATA_DIR/$SEASON"
    echo "   Run scraper first: npx tsx scripts/scrape.ts <url>"
    exit 1
  fi
  echo "Target season: $SEASON"
fi

if [ ! -d "$DATA_DIR" ] || [ -z "$(ls -A "$DATA_DIR" 2>/dev/null)" ]; then
  echo "❌ Data directory not found or empty: $DATA_DIR"
  exit 1
fi

# Ensure schema exists (no-op if already present)
npx wrangler d1 execute "$DB" --local --file=schema-v2.sql --yes >/dev/null 2>&1 || true

echo "Step 1: Normalizing data..."
npx tsx scripts/pipeline/2-normalize-data.ts "$DATA_DIR"
echo ""

echo "Step 2: Generating SQL (idempotent)..."
npx tsx scripts/pipeline/3-generate-sql.ts "$DATA_DIR" import_data_local.sql
echo ""

echo "Step 3: Importing to local DB (via node:sqlite)..."
DB_FILE=$(find .wrangler/state/v3/d1 -name "*.sqlite" | head -1)
if [ -z "$DB_FILE" ]; then
  echo "❌ Could not locate local sqlite file"
  exit 1
fi
node scripts/pipeline/import-local.mjs import_data_local.sql "$DB_FILE"
echo "✓ Local sync complete."
