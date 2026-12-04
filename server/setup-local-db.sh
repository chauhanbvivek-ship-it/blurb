#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -gt 1 ] || { [ "$#" -eq 1 ] && [ "$1" != "--replace-existing" ]; }; then
  echo "Usage: ./setup-local-db.sh [--replace-existing]" >&2
  exit 2
fi

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "$SCRIPT_DIR/.." && pwd)"
VENV="$REPO_ROOT/.venv"
REPLACE_EXISTING="${1:-}"

if ! command -v psql >/dev/null 2>&1 || ! command -v pg_isready >/dev/null 2>&1; then
  echo "PostgreSQL client tools are missing. Install PostgreSQL 16 first." >&2
  exit 1
fi

if ! pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
  sudo -A pg_ctlcluster 16 main start
fi

sudo -A -u postgres psql -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'blurb_local') THEN
    CREATE ROLE blurb_local LOGIN PASSWORD 'blurb_local_dev';
  END IF;
END
$$;

ALTER ROLE blurb_local WITH LOGIN PASSWORD 'blurb_local_dev';

SELECT 'CREATE DATABASE blurb_local OWNER blurb_local'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'blurb_local')
\gexec

ALTER DATABASE blurb_local OWNER TO blurb_local;
SQL

existing_books="$(PGPASSWORD=blurb_local_dev psql -h 127.0.0.1 -U blurb_local \
  -d blurb_local -tAc "SELECT COUNT(*) FROM books" 2>/dev/null || echo 0)"
if [ "$existing_books" -gt 0 ] && [ "$REPLACE_EXISTING" != "--replace-existing" ]; then
  echo "The local database already contains books. Re-run with --replace-existing to replace its data." >&2
  exit 1
fi

if [ ! -x "$VENV/bin/python" ]; then
  python3 -m venv "$VENV"
fi
"$VENV/bin/python" -m pip install -r "$REPO_ROOT/etl/requirements.txt"

cd "$REPO_ROOT"
python_args=("$VENV/bin/python")
"${python_args[@]}" etl/download_goodreads.py

PGPASSWORD=blurb_local_dev psql -h 127.0.0.1 -U blurb_local -d blurb_local \
  -v ON_ERROR_STOP=1 -f "$REPO_ROOT/schema.sql"

RDS_HOST=127.0.0.1 \
RDS_PORT=5432 \
RDS_DB=blurb_local \
RDS_USER=blurb_local \
RDS_PASS=blurb_local_dev \
RDS_SSLMODE=disable \
  "${python_args[@]}" "$REPO_ROOT/etl/load_data.py"

if [ ! -f "$SCRIPT_DIR/.env.local" ]; then
  cat > "$SCRIPT_DIR/.env.local" <<'ENV'
PORT=3000
DATABASE_URL=postgresql://blurb_local:blurb_local_dev@127.0.0.1:5432/blurb_local
DATABASE_SSL=false
ENV
  chmod 600 "$SCRIPT_DIR/.env.local"
  echo "Created server/.env.local for the local database."
fi

echo "Full Goodreads comics/graphic dataset is loaded into blurb_local."
