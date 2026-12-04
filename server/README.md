# Blurb API

Standalone Node.js API for the Blurb graphic-novel discovery app. It reads the existing PostgreSQL schema in [`../schema.sql`](../schema.sql) and does not modify the database.

## Run

Requires Node.js 20+ and a PostgreSQL database loaded with the Blurb schema/data.

```bash
cd server
npm install
cp .env.example .env
# Set DATABASE_URL (and DATABASE_SSL=true if your PostgreSQL host requires TLS)
npm start
```

The API listens on port `3000` by default. Configure `PORT` to change it. The server loads `server/.env` first, then the repository-root `.env` as a fallback. Database credentials belong in a local `.env` file and should never be committed.

## Local PostgreSQL database

On Ubuntu/WSL, install PostgreSQL 16 and run the local setup script:

```bash
sudo -A apt-get install postgresql
cd server
./setup-local-db.sh --replace-existing
npm start
```

The setup script downloads the five Goodreads Comics & Graphic source files, creates a Python virtual environment, installs `etl/requirements.txt`, initializes `blurb_local`, and runs the ETL from `etl/`. It writes ignored `server/.env.local` settings, which take precedence over `.env` so remote settings remain unchanged. The local database uses a development-only password and should not be exposed outside the machine.

`--replace-existing` is required when the local database already contains books because the schema script drops and recreates its tables. Downloads stay in the ignored repository `data/` directory, so rerunning the import skips files that are already complete.

## Routes

All routes are read-only and return JSON.

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Check API and database connectivity |
| `GET /api/books` | Search/filter books |
| `GET /api/books/:bookId` | Book metadata, authors, and genres |
| `GET /api/books/:bookId/reviews` | Up to 20 most-helpful written reviews |
| `GET /api/books/:bookId/recommendations` | Reader-overlap recommendations |
| `GET /api/books/:bookId/similar` | Goodreads similar-book links |
| `GET /api/books/hidden-gems` | Highly rated books below their top genre's 25th percentile |
| `GET /api/books/divisive` | Most divisive books by sample rating standard deviation |
| `GET /api/authors/top-rated` | Top authors with at least five rated books |
| `GET /api/insights/genres` | Genre rating and popularity summary |
| `GET /api/insights/genres-on-the-rise` | Compare newer and older book ratings by genre |
| `GET /api/insights/publication-years` | Book counts and average page counts by publication year |

Book search accepts `q` (or `title`), `author`, `genre`, `year`, `yearFrom`, `yearTo`, `sortBy` (`title`, `rating`, `ratings`, `year`), `order` (`asc`, `desc`), `limit` (1–100), and `offset`. It returns `{ items, total, limit, offset }`. Search filters can be combined; `year` cannot be combined with a year range.

Invalid parameters return HTTP 400, an unknown book detail returns HTTP 404, and unexpected database errors return HTTP 500.
