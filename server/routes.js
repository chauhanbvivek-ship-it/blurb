const express = require("express");

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_OFFSET = 100000;
const MAX_SEARCH_LENGTH = 100;

class ValidationError extends Error {}

const NUMERIC_FIELDS = new Set([
  "author_id",
  "book_id",
  "book_count",
  "books_after_2010",
  "controversy_rank",
  "engagement_score",
  "five_stars",
  "genre_count",
  "n_comments",
  "n_votes",
  "num_books",
  "num_pages",
  "one_stars",
  "publication_year",
  "ratings_count",
  "reviews_written",
  "shared_readers",
  "total_rated",
  "total_ratings",
]);

function normalizeRows(rows) {
  return rows.map((row) =>
    Object.fromEntries(
      Object.entries(row).map(([key, value]) => {
        if (NUMERIC_FIELDS.has(key) && value !== null && value !== undefined) {
          const number = Number(value);
          if (Number.isSafeInteger(number)) {
            return [key, number];
          }
        }
        return [key, value];
      }),
    ),
  );
}

function parseInteger(value, name, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new ValidationError(`${name} must be an integer`);
  }

  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new ValidationError(`${name} must be between ${min} and ${max}`);
  }

  return number;
}

function parsePositiveId(value, name = "bookId") {
  return parseInteger(value, name, { min: 1 });
}

function parseSearchText(value, name) {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || value.length > MAX_SEARCH_LENGTH) {
    throw new ValidationError(`${name} must be a string of at most ${MAX_SEARCH_LENGTH} characters`);
  }

  const text = value.trim();
  return text || undefined;
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function createRouter(pool) {
  const router = express.Router();

  router.get("/api/health", asyncRoute(async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  }));

  router.get("/api/books", asyncRoute(async (req, res) => {
    const search = parseSearchText(req.query.q ?? req.query.title, "q");
    const author = parseSearchText(req.query.author, "author");
    const genre = parseSearchText(req.query.genre, "genre");
    const year = req.query.year === undefined
      ? undefined
      : parseInteger(req.query.year, "year", { min: 0, max: 9999 });
    const yearFrom = req.query.yearFrom === undefined
      ? undefined
      : parseInteger(req.query.yearFrom, "yearFrom", { min: 0, max: 9999 });
    const yearTo = req.query.yearTo === undefined
      ? undefined
      : parseInteger(req.query.yearTo, "yearTo", { min: 0, max: 9999 });
    if (year !== undefined && (yearFrom !== undefined || yearTo !== undefined)) {
      throw new ValidationError("year cannot be combined with yearFrom or yearTo");
    }
    if (yearFrom !== undefined && yearTo !== undefined && yearFrom > yearTo) {
      throw new ValidationError("yearFrom must be less than or equal to yearTo");
    }

    const limit = req.query.limit === undefined
      ? DEFAULT_PAGE_SIZE
      : parseInteger(req.query.limit, "limit", { min: 1, max: MAX_PAGE_SIZE });
    const offset = req.query.offset === undefined
      ? 0
      : parseInteger(req.query.offset, "offset", { max: MAX_OFFSET });

    const conditions = [];
    const values = [];
    const bind = (value) => {
      values.push(value);
      return `$${values.length}`;
    };

    if (search) {
      const parameter = bind(search);
      conditions.push(`strpos(lower(b.title), lower(${parameter})) > 0`);
    }
    if (author) {
      const parameter = bind(author);
      conditions.push(`EXISTS (
        SELECT 1 FROM book_authors ba
        JOIN authors a ON a.author_id = ba.author_id
        WHERE ba.book_id = b.book_id
          AND strpos(lower(a.name), lower(${parameter})) > 0
      )`);
    }
    if (genre) {
      const parameter = bind(genre);
      conditions.push(`EXISTS (
        SELECT 1 FROM book_genres bg
        JOIN genres g ON g.genre_id = bg.genre_id
        WHERE bg.book_id = b.book_id AND lower(g.name) = lower(${parameter})
      )`);
    }
    if (year !== undefined) {
      conditions.push(`b.publication_year = ${bind(year)}`);
    } else {
      if (yearFrom !== undefined) {
        conditions.push(`b.publication_year >= ${bind(yearFrom)}`);
      }
      if (yearTo !== undefined) {
        conditions.push(`b.publication_year <= ${bind(yearTo)}`);
      }
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const sortColumns = {
      title: "b.title",
      rating: "b.average_rating",
      ratings: "b.ratings_count",
      year: "b.publication_year",
    };
    const sortBy = req.query.sortBy === undefined ? "rating" : req.query.sortBy;
    if (typeof sortBy !== "string" || !Object.hasOwn(sortColumns, sortBy)) {
      throw new ValidationError("sortBy must be one of: title, rating, ratings, year");
    }
    const order = req.query.order === undefined
      ? (sortBy === "title" ? "ASC" : "DESC")
      : typeof req.query.order === "string" && req.query.order.toLowerCase() === "asc"
        ? "ASC"
        : typeof req.query.order === "string" && req.query.order.toLowerCase() === "desc"
          ? "DESC"
          : null;
    if (!order) {
      throw new ValidationError("order must be asc or desc");
    }

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM books b ${where}`,
      values,
    );
    const resultValues = [...values, limit, offset];
    const booksResult = await pool.query(
      `SELECT b.book_id, b.title, b.publication_year, b.average_rating::float8 AS average_rating,
              b.ratings_count, author_names.authors
       FROM books b
       LEFT JOIN LATERAL (
         SELECT STRING_AGG(DISTINCT a.name, ', ' ORDER BY a.name) AS authors
         FROM book_authors ba
         JOIN authors a ON a.author_id = ba.author_id
         WHERE ba.book_id = b.book_id
       ) author_names ON TRUE
       ${where}
       ORDER BY ${sortColumns[sortBy]} ${order} NULLS LAST, b.book_id ASC
       LIMIT $${resultValues.length - 1} OFFSET $${resultValues.length}`,
      resultValues,
    );

    res.json({
      items: normalizeRows(booksResult.rows),
      total: countResult.rows[0].total,
      limit,
      offset,
    });
  }));

  router.get("/api/books/hidden-gems", asyncRoute(async (_req, res) => {
    const result = await pool.query(`
      WITH top_genre_books AS (
        SELECT DISTINCT ON (bg.book_id) bg.book_id, bg.genre_id
        FROM book_genres bg
        ORDER BY bg.book_id, bg.tag_count DESC, bg.genre_id
      ),
      genre_thresholds AS (
        SELECT tgb.genre_id,
               PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY b.ratings_count) AS p25
        FROM top_genre_books tgb
        JOIN books b ON b.book_id = tgb.book_id
        WHERE b.ratings_count IS NOT NULL
        GROUP BY tgb.genre_id
      )
      SELECT b.book_id, b.title, g.name AS top_genre,
             b.average_rating::float8 AS average_rating, b.ratings_count
      FROM books b
      JOIN top_genre_books tgb ON tgb.book_id = b.book_id
      JOIN genres g ON g.genre_id = tgb.genre_id
      JOIN genre_thresholds gt ON gt.genre_id = tgb.genre_id
      WHERE b.average_rating >= 4.30
        AND b.ratings_count IS NOT NULL
        AND b.ratings_count < gt.p25
      ORDER BY b.average_rating DESC, b.ratings_count ASC, b.book_id ASC
      LIMIT 50
    `);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/authors/top-rated", asyncRoute(async (_req, res) => {
    const result = await pool.query(`
      WITH author_stats AS (
        SELECT a.author_id, a.name, COUNT(*)::int AS book_count,
               AVG(b.average_rating) AS avg_book_rating
        FROM authors a
        JOIN book_authors ba ON ba.author_id = a.author_id
        JOIN books b ON b.book_id = ba.book_id
        WHERE b.average_rating IS NOT NULL
        GROUP BY a.author_id, a.name
        HAVING COUNT(*) >= 5
      ),
      top_authors AS MATERIALIZED (
        SELECT author_id, name, book_count, avg_book_rating
        FROM author_stats
        ORDER BY avg_book_rating DESC, book_count DESC, author_id
        LIMIT 50
      )
      SELECT s.author_id, s.name, s.book_count,
             ROUND(s.avg_book_rating, 2)::float8 AS avg_book_rating,
             highest.title AS highest_rated_title
      FROM top_authors s
      LEFT JOIN LATERAL (
        SELECT b.title
        FROM book_authors ba
        JOIN books b ON b.book_id = ba.book_id
        WHERE ba.author_id = s.author_id AND b.average_rating IS NOT NULL
        ORDER BY b.average_rating DESC, b.ratings_count DESC NULLS LAST, b.book_id ASC
        LIMIT 1
      ) highest ON TRUE
      ORDER BY s.avg_book_rating DESC, s.book_count DESC, s.author_id ASC
    `);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/books/divisive", asyncRoute(async (_req, res) => {
    const result = await pool.query(`
      WITH ranked_books AS (
        SELECT b.book_id, b.title, b.average_rating::float8 AS average_rating,
               COUNT(*)::int AS total_rated,
               COUNT(*) FILTER (WHERE i.rating = 5)::int AS five_stars,
               COUNT(*) FILTER (WHERE i.rating = 1)::int AS one_stars,
               ROUND(STDDEV_SAMP(i.rating)::numeric, 2)::float8 AS rating_stddev,
               RANK() OVER (ORDER BY STDDEV_SAMP(i.rating) DESC NULLS LAST) AS controversy_rank
        FROM interactions i
        JOIN books b ON b.book_id = i.book_id
        WHERE i.rating BETWEEN 1 AND 5
        GROUP BY b.book_id, b.title, b.average_rating
        HAVING COUNT(*) >= 50
      )
      SELECT book_id, title, average_rating, total_rated, five_stars,
             one_stars, rating_stddev, controversy_rank
      FROM ranked_books
      WHERE controversy_rank <= 25
      ORDER BY controversy_rank, book_id
    `);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/insights/genres", asyncRoute(async (_req, res) => {
    const result = await pool.query(`
      SELECT g.genre_id, g.name AS genre, COUNT(DISTINCT b.book_id)::int AS num_books,
             ROUND(AVG(b.average_rating), 2)::float8 AS avg_rating,
             COALESCE(SUM(b.ratings_count), 0)::bigint AS total_ratings
      FROM genres g
      JOIN book_genres bg ON bg.genre_id = g.genre_id
      JOIN books b ON b.book_id = bg.book_id
      WHERE b.average_rating IS NOT NULL
      GROUP BY g.genre_id, g.name
      HAVING COUNT(DISTINCT b.book_id) >= 10
      ORDER BY avg_rating DESC NULLS LAST, g.name
    `);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/insights/genres-on-the-rise", asyncRoute(async (_req, res) => {
    const result = await pool.query(`
      SELECT g.name AS genre,
             ROUND(AVG(b.average_rating) FILTER (WHERE b.publication_year > 2010), 2)::float8
               AS avg_after_2010,
             ROUND(AVG(b.average_rating) FILTER (WHERE b.publication_year < 2000), 2)::float8
               AS avg_before_2000,
             COUNT(*) FILTER (WHERE b.publication_year > 2010)::int AS books_after_2010,
             ROUND((
               AVG(b.average_rating) FILTER (WHERE b.publication_year > 2010)
               - AVG(b.average_rating) FILTER (WHERE b.publication_year < 2000)
             ), 2)::float8 AS rating_change
      FROM genres g
      JOIN book_genres bg ON bg.genre_id = g.genre_id
      JOIN books b ON b.book_id = bg.book_id
      WHERE b.average_rating IS NOT NULL
      GROUP BY g.name
      HAVING AVG(b.average_rating) FILTER (WHERE b.publication_year > 2010)
           > AVG(b.average_rating) FILTER (WHERE b.publication_year < 2000)
      ORDER BY rating_change DESC, g.name
    `);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/insights/publication-years", asyncRoute(async (_req, res) => {
    const result = await pool.query(`
      SELECT publication_year, COUNT(*)::int AS num_books,
             ROUND(AVG(num_pages), 1)::float8 AS avg_pages
      FROM books
      WHERE publication_year IS NOT NULL
      GROUP BY publication_year
      ORDER BY publication_year
    `);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/books/:bookId/recommendations", asyncRoute(async (req, res) => {
    const bookId = parsePositiveId(req.params.bookId);
    const result = await pool.query(`
      WITH shared_readers AS MATERIALIZED (
        SELECT liked_other.book_id,
               COUNT(DISTINCT liked_target.user_id)::int AS shared_readers
        FROM interactions liked_target
        JOIN interactions liked_other
          ON liked_target.user_id = liked_other.user_id
        WHERE liked_target.book_id = $1
          AND liked_target.rating >= 4
          AND liked_other.rating >= 4
          AND liked_other.book_id <> $1
        GROUP BY liked_other.book_id
        HAVING COUNT(DISTINCT liked_target.user_id) >= 2
      )
      SELECT b.book_id, b.title,
             b.average_rating::float8 AS average_rating,
             b.ratings_count, sr.shared_readers
      FROM shared_readers sr
      JOIN books b ON b.book_id = sr.book_id
      ORDER BY sr.shared_readers DESC, b.average_rating DESC NULLS LAST,
               b.book_id
      LIMIT 20
    `, [bookId]);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/books/:bookId/similar", asyncRoute(async (req, res) => {
    const bookId = parsePositiveId(req.params.bookId);
    const result = await pool.query(`
      SELECT b.book_id, b.title, b.publication_year,
             b.average_rating::float8 AS average_rating, b.ratings_count
      FROM similar_books sb
      JOIN books b ON b.book_id = sb.similar_book_id
      WHERE sb.book_id = $1
      ORDER BY b.average_rating DESC NULLS LAST, b.ratings_count DESC NULLS LAST,
               b.book_id ASC
      LIMIT 20
    `, [bookId]);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/books/:bookId/reviews", asyncRoute(async (req, res) => {
    const bookId = parsePositiveId(req.params.bookId);
    const result = await pool.query(`
      SELECT r.review_id, r.user_id, r.rating, r.review_text,
             r.review_date, r.n_votes, r.n_comments,
             (COALESCE(r.n_votes, 0) + COALESCE(r.n_comments, 0))::int AS engagement_score
      FROM reviews r
      WHERE r.book_id = $1
        AND r.review_text IS NOT NULL
        AND TRIM(r.review_text) <> ''
      ORDER BY engagement_score DESC, r.review_date DESC NULLS LAST, r.review_id
      LIMIT 20
    `, [bookId]);
    res.json(normalizeRows(result.rows));
  }));

  router.get("/api/books/:bookId", asyncRoute(async (req, res) => {
    const bookId = parsePositiveId(req.params.bookId);
    const result = await pool.query(`
      SELECT b.book_id, b.title, b.publisher, b.publication_year, b.format,
             b.num_pages, b.average_rating::float8 AS average_rating, b.ratings_count,
             author_names.authors, genre_names.genres
      FROM books b
      LEFT JOIN LATERAL (
        SELECT STRING_AGG(DISTINCT a.name, ', ' ORDER BY a.name) AS authors
        FROM book_authors ba
        JOIN authors a ON a.author_id = ba.author_id
        WHERE ba.book_id = b.book_id
      ) author_names ON TRUE
      LEFT JOIN LATERAL (
        SELECT ARRAY_AGG(g.name ORDER BY g.name) AS genres
        FROM book_genres bg
        JOIN genres g ON g.genre_id = bg.genre_id
        WHERE bg.book_id = b.book_id
      ) genre_names ON TRUE
      WHERE b.book_id = $1
    `, [bookId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Book not found" });
    }
    res.json(normalizeRows(result.rows)[0]);
  }));

  router.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  router.use((error, _req, res, _next) => {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  });

  return router;
}

module.exports = { createRouter };
