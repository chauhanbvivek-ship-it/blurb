# Blurb: Finding Your Next Graphic Novel

**CIS 5500 — Database & Information Systems, Fall 2026**

Team: Angie Choi, Vivek Chauhan, Mariya Siddiqui, Sunni Lowe

---

## Overview

Blurb helps readers discover graphic novels and comics through data-driven recommendations. The application is backed by the [UCSD Goodreads Book Graph](https://mengtingwan.github.io/data/goodreads.html) (Comics & Graphic subset), which contains:

Counts below are from the complete local import and verified against PostgreSQL.

| Table | Rows |
|---|---|
| books | 89,411 |
| authors | 31,703 |
| book_authors | 207,362 |
| genres | 10 |
| book_genres | 295,658 |
| users | 342,415 |
| interactions | 7,347,630 |
| reviews | 542,338 |
| similar_books | 393,467 |

## Database

- **Engine:** PostgreSQL 16 on AWS RDS (`db.t4g.micro`, `us-east-1`)
- **Host:** `database-1.cwfuy7jt6vft.us-east-1.rds.amazonaws.com`
- **Database:** `blurb`
- **Read-only credentials:** user `grader` / password `BlurbGuest2026`

## Schema

See [`schema.sql`](schema.sql) for the full DDL. The ER diagram is in [`er_diagram.svg`](er_diagram.svg).

**9 tables** in 3NF:
- `books` — one row per book (89K)
- `authors` — one row per author (31.7K)
- `book_authors` — many-to-many junction
- `genres` / `book_genres` — genre tags with tag counts
- `users` — reader identifiers (anonymised 32-char hex hashes)
- `interactions` — 7.3M user–book events (read flag + 0–5 rating)
- `reviews` — 542K written reviews with votes and comments
- `similar_books` — Goodreads "readers also enjoyed" edges

## Data Cleaning & Entity Resolution

The raw dataset is five gzip-compressed JSON files (one JSON object per line). The ETL script [`etl/load_data.py`](etl/load_data.py) handles all cleaning:

1. **Type coercion** — Every numeric field in the source JSON is a string. The ETL converts to `INT`, `BIGINT`, `NUMERIC`, or `FLOAT` as appropriate. Empty strings become `NULL`.

2. **Deduplication** — Books, authors, interactions, and reviews are deduplicated by their primary key during load. For interactions, duplicate `(user_id, book_id)` pairs are dropped (the first occurrence wins).

3. **Foreign-key integrity** — Tables are loaded in dependency order (books → authors → book_authors → genres → users → interactions → reviews → similar_books). Authors that don't appear in any book's author list are excluded. Reviews referencing unknown users are skipped. Similar-book edges where either endpoint is outside the comics subset are dropped.

4. **Nested-object extraction** — Author IDs and similar-book IDs are embedded inside book JSON objects as nested arrays. The ETL extracts them during the books pass and loads the junction tables afterward.

5. **Date parsing** — Review dates arrive as `"Wed Sep 06 00:00:00 -0700 2017"` and are normalised to `TIMESTAMP` format.

6. **Streaming bulk load** — The 7.3M-row interactions file is streamed in batches of 500K rows using PostgreSQL `COPY` (tab-separated, `\N` for NULLs) to avoid loading the entire file into memory.

## Run Locally

### Requirements

- PostgreSQL 16
- Node.js 20 or newer
- Python 3

### First-time database setup

The local setup script installs the Python dependencies, downloads the source dataset (about 620 MB compressed), creates the local database, and runs the ETL:

```bash
./server/setup-local-db.sh
```

The import takes about 15 minutes on a laptop. The script creates `server/.env.local` for the local API connection. To intentionally replace an existing local import, run `./server/setup-local-db.sh --replace-existing`; this recreates the database tables.

### Start the application

In one terminal, start the API:

```bash
cd server
npm install
npm start
```

In a second terminal, start the frontend:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open the local URL printed by Vite. The frontend connects to `http://localhost:3000` by default; set `VITE_API_BASE_URL` in `client/.env` to use another API URL. For an existing PostgreSQL database instead of the local setup, configure `DATABASE_URL` and `DATABASE_SSL` in `server/.env` using [`server/.env.example`](server/.env.example).

## Dependencies

Dependency lists and lockfiles are included in the repository:

- Python ETL/downloader: [`etl/requirements.txt`](etl/requirements.txt)
- Node.js API: [`server/package.json`](server/package.json) and [`server/package-lock.json`](server/package-lock.json)
- React frontend: [`client/package.json`](client/package.json) and [`client/package-lock.json`](client/package-lock.json)

Install packages locally with the commands above. Generated package directories (`node_modules` and `.venv`) and downloaded source data are excluded from Git.

## Queries

[`queries.sql`](queries.sql) preserves the original Milestone 3 query numbering (8 simple, 4 complex). The final API specification uses revised query labels for its core complex features; the optimization table below follows those API-spec labels, and the implemented SQL is in [`server/routes.js`](server/routes.js).

### Complex Queries — Optimization Summary

| # | Name | Techniques | Before | After | Speedup |
|---|---|---|---|---|---|
| Q3 | Readers Also Loved | Self-join, COUNT(DISTINCT), GROUP BY, HAVING, MATERIALIZED CTE | 53.348 ms | 21.239 ms | 2.5× |
| Q4 | Hidden Gems | PERCENTILE_CONT, DISTINCT ON, CTEs, multi-table joins | 28.924 s | 0.437 s | 66.2× |
| Q5 | Top-Rated Authors | COUNT, AVG, LATERAL JOIN, MATERIALIZED CTE, aggregation optimization | 487.608 ms | 364.421 ms | 1.3× |
| Q11 | Divisive Books | STDDEV, FILTER, RANK(), HAVING, index-only scan | 18.298 s | 1.030 s | 17.8× |

**"Before" conditions:** all custom indexes dropped, `max_parallel_workers_per_gather = 0`, `enable_hashjoin = off`.

**"After" conditions:** custom indexes created (see below); other planner settings are unchanged except for Q11's benchmark-only `enable_seqscan` override noted below.

The revised API-spec numbering differs from the original SQL file: Readers Also Loved is Q3, Hidden Gems Q4, Top-Rated Authors Q5, and Divisive Books Q11. In the original `queries.sql`, Readers Also Loved is Q9, Hidden Gems Q10, and Divisive Books Q11; it has Q8 Prolific Authors instead of the revised Top-Rated Authors query.

### Indexes

```sql
-- Partial indexes
CREATE INDEX idx_interactions_rating_user_book ON interactions (rating, user_id, book_id) WHERE rating >= 4;
CREATE INDEX idx_reviews_book_engagement ON reviews (book_id, n_votes DESC, n_comments DESC) WHERE review_text IS NOT NULL;
CREATE INDEX idx_books_pubyear ON books (publication_year) WHERE publication_year IS NOT NULL;

-- Expression index
CREATE INDEX idx_books_title_lower ON books (LOWER(title) text_pattern_ops);

-- Covering / composite indexes
CREATE INDEX idx_book_genres_book_tagcount ON book_genres (book_id, tag_count DESC, genre_id);
CREATE INDEX idx_book_authors_author ON book_authors (author_id, book_id);
CREATE INDEX idx_interactions_book_rating ON interactions (book_id, rating);

-- Single-column FK indexes
CREATE INDEX idx_interactions_user ON interactions (user_id);
CREATE INDEX idx_reviews_book ON reviews (book_id);
CREATE INDEX idx_book_genres_genre ON book_genres (genre_id);
CREATE INDEX idx_similar_books_target ON similar_books (similar_book_id);
CREATE INDEX idx_books_title ON books (title);
```

## Frontend

The standalone React and Material UI client lives in [`client/`](client/README.md). To create production assets, run `npm run build` from `client/`.

## Repository Structure

```
├── README.md              ← this file
├── client/                ← standalone React + Material UI frontend
├── server/                ← standalone Node.js API
├── schema.sql             ← DDL (CREATE TABLE statements)
├── queries.sql            ← all 12 queries with comments
├── er_diagram.svg         ← entity-relationship diagram
├── etl/                   ← data download, cleaning, ingestion, dependencies
│   ├── download_goodreads.py
│   ├── load_data.py
│   └── requirements.txt
├── server/package.json    ← API dependencies and scripts
├── client/package.json    ← frontend dependencies and scripts
├── .gitignore             ← excludes data/, .env, etc.
└── data/                  ← raw JSON files (not committed)
```
