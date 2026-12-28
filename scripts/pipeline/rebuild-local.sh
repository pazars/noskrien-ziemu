#!/usr/bin/env bash
# Rebuild LOCAL D1 database from scratch (schema + all data)
# Usage: ./scripts/pipeline/rebuild-local.sh [data_dir]
set -e

DATA_DIR="${1:-data}"
DB="noskrien-ziemu"

echo "=== Rebuild LOCAL D1 from scratch ==="
echo "Data dir: $DATA_DIR"
echo ""

# 1. Reset schema (drop + recreate tables) via wrangler (small file, safe)
echo "Step 1: Resetting schema..."
npx wrangler d1 execute "$DB" --local --file=schema-v2.sql --yes >/dev/null
echo "✓ Schema reset"
echo ""

# 2. Import data if available
if [ -d "$DATA_DIR" ] && [ -n "$(ls -A "$DATA_DIR" 2>/dev/null)" ]; then
  echo "Step 2: Normalizing data..."
  npx tsx scripts/pipeline/2-normalize-data.ts "$DATA_DIR"
  echo ""

  echo "Step 3: Generating SQL..."
  npx tsx scripts/pipeline/3-generate-sql.ts "$DATA_DIR" import_data_local.sql
  echo ""

  echo "Step 4: Importing to local DB (via node:sqlite, avoids workerd crash)..."
  DB_FILE=$(find .wrangler/state/v3/d1 -name "*.sqlite" | head -1)
  if [ -z "$DB_FILE" ]; then
    echo "❌ Could not locate local sqlite file"
    exit 1
  fi
  node scripts/pipeline/import-local.mjs import_data_local.sql "$DB_FILE"
  echo "✓ Data imported"
else
  echo "No data directory found ($DATA_DIR). Database left with empty schema."
fi

echo ""
echo "✓ Local rebuild complete."
