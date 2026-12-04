import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  TextField,
  ThemeProvider,
  Typography,
  createTheme,
} from "@mui/material";
import AutoStoriesRoundedIcon from "@mui/icons-material/AutoStoriesRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import ExploreRoundedIcon from "@mui/icons-material/ExploreRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import LocalFireDepartmentRoundedIcon from "@mui/icons-material/LocalFireDepartmentRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import { apiGet, getBooks } from "./api";
import BookCard from "./components/BookCard";
import BookCover from "./components/BookCover";
import BookDetailDialog from "./components/BookDetailDialog";
import "./App.css";

const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#234c41", contrastText: "#fffdf7" },
    secondary: { main: "#da7759" },
    background: { default: "#f7f6f1", paper: "#fffefa" },
    text: { primary: "#20352f", secondary: "#728079" },
    divider: "#e9e8df",
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"DM Sans", "Avenir Next", Avenir, sans-serif',
    button: { textTransform: "none", fontWeight: 700 },
    h1: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 500 },
    h2: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 500 },
    h3: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 500 },
    h4: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 500 },
  },
});

const numberFormat = new Intl.NumberFormat("en-US");
const emptyFilters = { q: "", author: "", genre: "", yearFrom: "", yearTo: "", sortBy: "rating" };

function SectionHeading({ eyebrow, title, description, action, onAction }) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <Typography variant="h4" className="section-title">{title}</Typography>
        {description && <Typography className="section-description">{description}</Typography>}
      </div>
      {action && (
        <Button className="section-action" endIcon={<ArrowForwardRoundedIcon />} onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

function BookShelf({ title, eyebrow, description, books, loading, error, onOpenBook, badge, action, onAction }) {
  return (
    <section className="shelf-section">
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={action}
        onAction={onAction}
      />
      {error && <Alert severity="error" className="section-alert">{error}</Alert>}
      {loading ? (
        <div className="book-grid">
          {Array.from({ length: 5 }, (_, index) => (
            <div className="book-skeleton" key={index}>
              <Skeleton variant="rounded" className="skeleton-cover" />
              <Skeleton width="84%" />
              <Skeleton width="56%" />
            </div>
          ))}
        </div>
      ) : books.length ? (
        <div className="book-grid">
          {books.slice(0, 5).map((book) => (
            <BookCard key={book.book_id} book={book} onClick={onOpenBook} badge={badge?.(book)} />
          ))}
        </div>
      ) : !error ? (
        <div className="empty-shelf">Nothing on this shelf just yet.</div>
      ) : null}
    </section>
  );
}

function SearchForm({ filters, setFilters, genres, onSubmit, loading }) {
  const [showFilters, setShowFilters] = useState(false);
  const update = (key) => (event) => setFilters((previous) => ({ ...previous, [key]: event.target.value }));

  return (
    <Paper component="form" elevation={0} className="search-panel" onSubmit={onSubmit}>
      <div className="search-main">
        <TextField
          fullWidth
          value={filters.q}
          onChange={update("q")}
          placeholder="Search by book title…"
          slotProps={{
            htmlInput: { "aria-label": "Search graphic novels by title" },
            input: {
              startAdornment: <InputAdornment position="start"><SearchRoundedIcon /></InputAdornment>,
            },
          }}
        />
        <Button type="submit" variant="contained" className="search-submit" disabled={loading}>
          {loading ? <CircularProgress size={20} color="inherit" /> : <>Find a story <ArrowForwardRoundedIcon /></>}
        </Button>
        <Button
          type="button"
          className={`filter-toggle ${showFilters ? "is-active" : ""}`}
          onClick={() => setShowFilters((visible) => !visible)}
          aria-expanded={showFilters}
          aria-label="Toggle advanced filters"
        >
          <TuneRoundedIcon />
        </Button>
      </div>
      {showFilters && (
        <div className="search-filters">
          <TextField
            label="Author"
            size="small"
            value={filters.author}
            onChange={update("author")}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <FormControl size="small">
            <InputLabel id="genre-label">Genre</InputLabel>
            <Select labelId="genre-label" value={filters.genre} label="Genre" onChange={update("genre")}>
              <MenuItem value="">All genres</MenuItem>
              {genres.map((item) => <MenuItem key={item.genre_id} value={item.genre}>{item.genre}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField
            label="From year"
            size="small"
            type="number"
            value={filters.yearFrom}
            onChange={update("yearFrom")}
            slotProps={{ htmlInput: { min: 0, max: 9999 } }}
          />
          <TextField
            label="To year"
            size="small"
            type="number"
            value={filters.yearTo}
            onChange={update("yearTo")}
            slotProps={{ htmlInput: { min: 0, max: 9999 } }}
          />
          <FormControl size="small">
            <InputLabel id="sort-label">Sort by</InputLabel>
            <Select labelId="sort-label" value={filters.sortBy} label="Sort by" onChange={update("sortBy")}>
              <MenuItem value="rating">Reader rating</MenuItem>
              <MenuItem value="ratings">Most rated</MenuItem>
              <MenuItem value="title">Title</MenuItem>
              <MenuItem value="year">Publication year</MenuItem>
            </Select>
          </FormControl>
        </div>
      )}
      <div className="search-hint">
        <span>Search book titles</span>
        <span className="search-hint-divider" />
        <span>Filter by genre, year, and more</span>
      </div>
    </Paper>
  );
}

function Hero({ featured, totalBooks, filters, setFilters, genres, onSearch, loading, onOpenBook }) {
  const spotlight = featured.slice(0, 3);
  const first = spotlight[0];
  return (
    <section className="hero-section">
      <div className="hero-copy">
        <span className="hero-overline"><span className="overline-mark" /> YOUR NEXT FAVORITE IS IN HERE</span>
        <Typography variant="h1" className="hero-title">
          Stories worth<br />getting <em>lost in.</em>
        </Typography>
        <Typography className="hero-description">
          Find your next graphic novel in a universe of reader ratings, unexpected gems, and stories waiting to be found.
        </Typography>
        <div className="hero-note">
          <span className="hero-note-icon"><AutoStoriesRoundedIcon /></span>
          <span><strong>{totalBooks ? `${numberFormat.format(totalBooks)}+` : "Thousands of"}</strong> stories in the collection</span>
        </div>
      </div>
      <div className="hero-art">
        <div className="hero-sun" />
        <div className="hero-sticker">A LITTLE<br />OUT OF<br />THE ORDINARY</div>
        <div className="hero-featured-books">
          {spotlight.length ? spotlight.map((book, index) => (
            <button
              type="button"
              className={`hero-book hero-book-${index + 1}`}
              onClick={() => onOpenBook(book)}
              key={book.book_id}
              aria-label={`View ${book.title}`}
            >
              <BookCover book={book} />
            </button>
          )) : (
            <div className="hero-book hero-book-1"><BookCover book={{ title: "Something wonderful", authors: "A BLURB PICK" }} /></div>
          )}
        </div>
        {first && (
          <div className="hero-caption">
            <span>THIS WEEK'S DISCOVERY</span>
            <strong>{first.title}</strong>
          </div>
        )}
      </div>
      <div className="hero-search">
        <SearchForm filters={filters} setFilters={setFilters} genres={genres} onSubmit={onSearch} loading={loading} />
      </div>
    </section>
  );
}

function SearchResults({ result, loading, error, onOpenBook, onPage }) {
  const page = Math.floor((result?.offset || 0) / (result?.limit || 20));
  const pageCount = Math.ceil((result?.total || 0) / (result?.limit || 20));
  return (
    <section className="results-section">
      <SectionHeading
        eyebrow="YOUR DISCOVERY LIST"
        title="The search is on."
        description={result ? `${numberFormat.format(result.total)} books to explore` : "Searching the collection"}
      />
      {error && <Alert severity="error" className="section-alert">{error}</Alert>}
      {loading ? (
        <div className="results-loading"><CircularProgress /><span>Looking through the shelves…</span></div>
      ) : result?.items?.length ? (
        <>
          <div className="book-grid results-grid">
            {result.items.map((book) => <BookCard key={book.book_id} book={book} onClick={onOpenBook} />)}
          </div>
          <div className="pagination-row">
            <Button startIcon={<ArrowBackRoundedIcon />} disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</Button>
            <span>Page {page + 1} of {Math.max(pageCount, 1)}</span>
            <Button endIcon={<ArrowForwardRoundedIcon />} disabled={page + 1 >= pageCount} onClick={() => onPage(page + 1)}>Next</Button>
          </div>
        </>
      ) : !error ? (
        <div className="no-results">
          <span className="no-results-icon"><SearchRoundedIcon /></span>
          <Typography variant="h5">No stories found this time.</Typography>
          <Typography>Try a broader title, a different author, or loosen your filters.</Typography>
        </div>
      ) : null}
    </section>
  );
}

function DiscoveryView({
  dashboard, filters, setFilters, genres, onSearch, searchLoading, searchResult, searchError,
  searched, onOpenBook, onPage, onGenre, onSeeInsights, onClearSearch,
}) {
  const sortedGenres = useMemo(() => [...genres].sort((a, b) => b.num_books - a.num_books).slice(0, 8), [genres]);

  return (
    <main>
      <Hero
        featured={dashboard.featured}
        totalBooks={dashboard.totalBooks}
        filters={filters}
        setFilters={setFilters}
        genres={genres}
        onSearch={onSearch}
        loading={searchLoading}
        onOpenBook={onOpenBook}
      />
      {searched ? (
        <section className="content-wrap search-view">
          <div className="search-view-tools">
            <Button onClick={onClearSearch} className="back-to-discover"><ArrowBackRoundedIcon /> Back to discovery</Button>
            <span>Filtered for your kind of story</span>
          </div>
          <SearchResults
            result={searchResult}
            loading={searchLoading}
            error={searchError}
            onOpenBook={onOpenBook}
            onPage={onPage}
          />
        </section>
      ) : (
        <div className="content-wrap">
          <div className="stat-ribbon">
            <div><MenuBookRoundedIcon /><strong>{dashboard.totalBooks ? numberFormat.format(dashboard.totalBooks) : "—"}</strong><span>books to discover</span></div>
            <div><ExploreRoundedIcon /><strong>{genres.length || "—"}</strong><span>reader-loved genres</span></div>
            <div><TrendingUpRoundedIcon /><strong>{dashboard.rising.length || "—"}</strong><span>genres on the rise</span></div>
            <p>Good stories travel.<br /><em>Let the readers lead.</em></p>
          </div>

          <BookShelf
            eyebrow="THE CROWD HAS GOOD TASTE"
            title="Readers can’t put these down."
            description="The books getting the most love from the Blurb community."
            books={dashboard.featured}
            loading={dashboard.loading.featured}
            error={dashboard.errors.featured}
            onOpenBook={onOpenBook}
            badge={(book) => book.ratings_count ? "MOST READ" : ""}
          />

          <section className="genre-discovery">
            <div className="genre-copy">
              <span className="eyebrow">PICK A PATH</span>
              <Typography variant="h4">What are you<br />in the mood for?</Typography>
              <Typography>Every genre opens a different door.</Typography>
            </div>
            <div className="genre-chips">
              {sortedGenres.map((item, index) => (
                <Chip
                  key={item.genre_id}
                  label={<>{item.genre}<span>{numberFormat.format(item.num_books)}</span></>}
                  onClick={() => onGenre(item.genre)}
                  className={`genre-chip genre-chip-${index % 4}`}
                />
              ))}
              {dashboard.errors.genres && <Alert severity="error">{dashboard.errors.genres}</Alert>}
            </div>
          </section>

          <BookShelf
            eyebrow="THE QUIETLY BRILLIANT ONES"
            title="Good books. Underrated stories."
            description="High ratings, fewer readers. Some of the best discoveries start here."
            books={dashboard.gems}
            loading={dashboard.loading.gems}
            error={dashboard.errors.gems}
            onOpenBook={onOpenBook}
            badge={() => "HIDDEN GEM"}
          />

          <section className="author-feature">
            <div className="author-feature-copy">
              <span className="eyebrow">THE MAKERS BEHIND THE PANELS</span>
              <Typography variant="h4">Great stories<br /><em>start somewhere.</em></Typography>
              <Typography>Meet the creators whose books readers keep coming back to.</Typography>
              <Button onClick={onSeeInsights} endIcon={<ArrowForwardRoundedIcon />}>Meet the authors</Button>
            </div>
            <div className="author-list">
              {dashboard.loading.authors ? (
                Array.from({ length: 4 }, (_, index) => (
                  <div className="author-row" key={index}>
                    <Skeleton variant="circular" width={32} height={32} />
                    <div><Skeleton width={120} /><Skeleton width={90} /></div>
                  </div>
                ))
              ) : dashboard.authors.slice(0, 4).map((author, index) => (
                <div className="author-row" key={author.author_id}>
                  <span className={`author-avatar author-avatar-${index % 4}`}>{author.name?.slice(0, 1) || "?"}</span>
                  <div>
                    <strong>{author.name}</strong>
                    <span>{author.book_count} books · {Number(author.avg_book_rating).toFixed(2)} avg. rating</span>
                    <span className="author-best-book">Top book · {author.highest_rated_title || "Not available"}</span>
                  </div>
                  <span className="author-rank">0{index + 1}</span>
                </div>
              ))}
              {dashboard.errors.authors && <Alert severity="error">{dashboard.errors.authors}</Alert>}
            </div>
          </section>

          <section className="insight-callout">
            <div className="insight-callout-icon"><InsightsRoundedIcon /></div>
            <div>
              <span className="eyebrow">A DIFFERENT KIND OF READ</span>
              <Typography variant="h5">The stories behind the stories.</Typography>
              <p>Explore what readers rate, which genres are finding new fans, and the books that split the room.</p>
            </div>
            <Button variant="contained" onClick={onSeeInsights} endIcon={<ArrowForwardRoundedIcon />}>Explore the data</Button>
          </section>
        </div>
      )}
    </main>
  );
}

function InsightsView({ dashboard, onOpenBook }) {
  const genresByRating = dashboard.genres.slice(0, 8);
  const largestGenre = Math.max(...genresByRating.map((item) => item.num_books || 0), 1);
  const recentYears = dashboard.years
    .filter((item) => item.publication_year >= 1980 && item.publication_year <= new Date().getFullYear())
    .slice(-16);
  const largestYearCount = Math.max(...recentYears.map((item) => item.num_books || 0), 1);

  return (
    <main className="insights-page">
      <section className="insights-hero">
        <div className="insights-hero-content">
          <span className="hero-overline"><span className="overline-mark" /> THE READER’S PERSPECTIVE</span>
          <Typography variant="h1">The story<br />behind <em>the story.</em></Typography>
          <p>Thousands of readers, millions of ratings, and a few surprising things the numbers have to say.</p>
        </div>
        <div className="insights-hero-mark"><InsightsRoundedIcon /></div>
      </section>
      <div className="content-wrap insights-content">
        <div className="insights-intro">
          <div><span className="eyebrow">A CLOSER LOOK</span><Typography variant="h4">A universe, in numbers.</Typography></div>
          <Typography>Every number comes from the Goodreads Comics &amp; Graphic dataset.</Typography>
        </div>
        <div className="insight-grid">
          <Paper elevation={0} className="insight-panel genre-panel">
            <div className="panel-title-row"><div><span className="eyebrow">WHAT READERS LOVE</span><Typography variant="h5">Genres by rating</Typography></div><span className="panel-icon"><LocalFireDepartmentRoundedIcon /></span></div>
            {dashboard.errors.genres && <Alert severity="error">{dashboard.errors.genres}</Alert>}
            {dashboard.loading.genres ? <div className="chart-loading"><CircularProgress /></div> : genresByRating.map((item) => (
              <div className="genre-bar-row" key={item.genre_id}>
                <span className="genre-bar-label">{item.genre}</span>
                <div className="genre-bar-track"><span style={{ width: `${Math.min(100, (item.num_books / largestGenre) * 100)}%` }} /></div>
                <strong>{Number(item.avg_rating).toFixed(2)}</strong>
              </div>
            ))}
            <p className="panel-footnote">Average Goodreads rating · number of books shown as bar length</p>
          </Paper>

          <Paper elevation={0} className="insight-panel rise-panel">
            <div className="panel-title-row"><div><span className="eyebrow">NEW READERS, NEW FAVORITES</span><Typography variant="h5">Genres on the rise</Typography></div><span className="panel-icon warm"><TrendingUpRoundedIcon /></span></div>
            {dashboard.errors.rising && <Alert severity="error">{dashboard.errors.rising}</Alert>}
            {dashboard.loading.rising ? <div className="chart-loading"><CircularProgress /></div> : dashboard.rising.length ? (
              dashboard.rising.slice(0, 7).map((item) => (
                <div className="rise-row" key={item.genre}>
                  <div className="rise-name"><span>{item.genre}</span><small>{numberFormat.format(item.books_after_2010)} books since 2010</small></div>
                  <div className="rise-ratings"><span>{Number(item.avg_before_2000).toFixed(1)}</span><ArrowForwardRoundedIcon /><strong>{Number(item.avg_after_2010).toFixed(1)}</strong></div>
                </div>
              ))
            ) : !dashboard.errors.rising ? <div className="empty-state">Not enough year-over-year data to compare.</div> : null}
            <p className="panel-footnote">Average rating: books published before 2000 → after 2010</p>
          </Paper>

          <Paper elevation={0} className="insight-panel year-panel">
            <div className="panel-title-row"><div><span className="eyebrow">A TIMELINE IN PANELS</span><Typography variant="h5">Books through the years</Typography></div><span className="panel-icon"><MenuBookRoundedIcon /></span></div>
            {dashboard.errors.years && <Alert severity="error">{dashboard.errors.years}</Alert>}
            {dashboard.loading.years ? <div className="chart-loading"><CircularProgress /></div> : (
              <div className="year-chart" aria-label="Books published by year">
                {recentYears.map((item) => (
                  <div className="year-bar-wrap" key={item.publication_year} title={`${item.publication_year}: ${numberFormat.format(item.num_books)} books`}>
                    <span className="year-bar-value">{item.num_books > largestYearCount * 0.72 ? numberFormat.format(item.num_books) : ""}</span>
                    <span className="year-bar" style={{ height: `${Math.max(4, (item.num_books / largestYearCount) * 100)}%` }} />
                    <span className="year-label">{String(item.publication_year).slice(-2)}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="panel-footnote">Number of books by publication year · last two digits shown</p>
          </Paper>

          <Paper elevation={0} className="insight-panel divisive-panel">
            <div className="panel-title-row"><div><span className="eyebrow">LOVE IT OR… REALLY LOVE IT?</span><Typography variant="h5">Books that divide</Typography></div><span className="panel-icon warm"><span>↯</span></span></div>
            {dashboard.errors.divisive && <Alert severity="error">{dashboard.errors.divisive}</Alert>}
            {dashboard.loading.divisive ? <div className="chart-loading"><CircularProgress /></div> : dashboard.divisive.slice(0, 5).map((book, index) => (
              <button className="divisive-row" onClick={() => onOpenBook(book)} key={book.book_id}>
                <span className="divisive-rank">0{index + 1}</span>
                <span className="divisive-book"><strong>{book.title}</strong><small>{numberFormat.format(book.total_rated)} ratings</small></span>
                <span className="divisive-balance"><i style={{ width: `${(book.five_stars / book.total_rated) * 100}%` }} /></span>
                <span className="divisive-score">{Number(book.rating_stddev).toFixed(2)}<small>split</small></span>
              </button>
            ))}
            <p className="panel-footnote">Among books with 50+ reader ratings · bar shows 5-star share</p>
          </Paper>
        </div>
        <section className="data-note"><AutoStoriesRoundedIcon /><span>Insights summarize reader ratings and publication data in the Blurb collection. They’re here to help you explore, not to tell you what to read.</span></section>
      </div>
    </main>
  );
}

function App() {
  const [view, setView] = useState("discover");
  const [selectedBook, setSelectedBook] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [searched, setSearched] = useState(false);
  const [searchResult, setSearchResult] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [apiStatus, setApiStatus] = useState("checking");
  const [dashboard, setDashboard] = useState({
    featured: [], gems: [], authors: [], genres: [], rising: [], years: [], divisive: [],
    totalBooks: 0,
    loading: { featured: true, gems: true, authors: true, genres: true, rising: true, years: true, divisive: true },
    errors: {},
  });

  useEffect(() => {
    let active = true;
    const sources = {
      health: () => apiGet("/api/health"),
      featured: () => getBooks({ sortBy: "ratings", order: "desc", limit: 8 }),
      gems: () => apiGet("/api/books/hidden-gems"),
      authors: () => apiGet("/api/authors/top-rated"),
      genres: () => apiGet("/api/insights/genres"),
      rising: () => apiGet("/api/insights/genres-on-the-rise"),
      years: () => apiGet("/api/insights/publication-years"),
      divisive: () => apiGet("/api/books/divisive"),
    };

    Promise.all(Object.entries(sources).map(async ([key, fetchData]) => {
      try {
        const data = await fetchData();
        if (!active) return;
        if (key === "health") {
          setApiStatus("online");
        } else {
          setDashboard((previous) => ({
            ...previous,
            [key]: key === "featured" ? data.items : data,
            ...(key === "featured" ? { totalBooks: data.total } : {}),
            ...(key === "genres" ? { genres: data } : {}),
            ...(key === "rising" ? { rising: data } : {}),
            ...(key === "years" ? { years: data } : {}),
            ...(key === "divisive" ? { divisive: data } : {}),
            loading: { ...previous.loading, [key]: false },
          }));
        }
      } catch (error) {
        if (!active) return;
        if (key === "health") {
          setApiStatus("offline");
        } else {
          setDashboard((previous) => ({
            ...previous,
            loading: { ...previous.loading, [key]: false },
            errors: { ...previous.errors, [key]: error.message },
          }));
        }
      }
    }));

    return () => { active = false; };
  }, []);

  async function submitSearch(event, offset = 0, overrideFilters = filters) {
    event?.preventDefault();
    setView("discover");
    setSearched(true);
    setSearchLoading(true);
    setSearchError("");
    try {
      const result = await getBooks({ ...overrideFilters, limit: 20, offset });
      setSearchResult(result);
    } catch (error) {
      setSearchResult(null);
      setSearchError(error.message);
    } finally {
      setSearchLoading(false);
    }
  }

  function chooseGenre(genre) {
    const nextFilters = { ...filters, genre };
    setFilters(nextFilters);
    submitSearch(null, 0, nextFilters);
  }

  function clearSearch() {
    setSearched(false);
    setSearchResult(null);
    setSearchError("");
    setFilters(emptyFilters);
  }

  function navigate(nextView) {
    setView(nextView);
    setSearched(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <ThemeProvider theme={theme}>
      <div className="app-shell">
        <header className="topbar">
          <div className="topbar-inner">
            <button className="brand" type="button" onClick={() => navigate("discover")} aria-label="Blurb home">
              <span className="brand-mark"><AutoStoriesRoundedIcon /></span>
              <span className="brand-name">blurb<span>.</span><small>FIND YOUR NEXT READ</small></span>
            </button>
            <nav className="main-nav" aria-label="Main navigation">
              <button className={view === "discover" ? "nav-link active" : "nav-link"} onClick={() => navigate("discover")}>Discover</button>
              <button className={view === "insights" ? "nav-link active" : "nav-link"} onClick={() => navigate("insights")}>The story in data</button>
            </nav>
            <div className="topbar-right">
              <span className={`api-indicator api-${apiStatus}`} title={`API ${apiStatus}`}><i />{apiStatus === "online" ? "Collection live" : apiStatus === "offline" ? "API offline" : "Connecting"}</span>
              <IconButton
                className="mobile-search"
                aria-label="Search books"
                onClick={() => { navigate("discover"); document.querySelector(".hero-search input")?.focus(); }}
              ><SearchRoundedIcon /></IconButton>
            </div>
          </div>
        </header>

        {apiStatus === "offline" && (
          <div className="api-warning">
            <Alert severity="warning">Can’t connect to the API. Start the server with <code>cd server &amp;&amp; npm start</code> to load the collection.</Alert>
          </div>
        )}

        {view === "discover" ? (
          <DiscoveryView
            dashboard={dashboard}
            filters={filters}
            setFilters={setFilters}
            genres={dashboard.genres}
            onSearch={submitSearch}
            searchLoading={searchLoading}
            searchResult={searchResult}
            searchError={searchError}
            searched={searched}
            onOpenBook={setSelectedBook}
            onPage={(page) => submitSearch(null, page * 20)}
            onGenre={chooseGenre}
            onSeeInsights={() => navigate("insights")}
            onClearSearch={clearSearch}
          />
        ) : (
          <InsightsView dashboard={dashboard} onOpenBook={setSelectedBook} />
        )}

        <footer className="site-footer">
          <div className="footer-brand"><span className="brand-mark"><AutoStoriesRoundedIcon /></span><span>blurb.</span></div>
          <span>Made for readers who follow the story.</span>
          <span>Powered by the Goodreads Comics &amp; Graphic dataset.</span>
        </footer>
        {selectedBook && (
          <BookDetailDialog
            key={selectedBook.book_id}
            book={selectedBook}
            onClose={() => setSelectedBook(null)}
            onOpenBook={setSelectedBook}
          />
        )}
      </div>
    </ThemeProvider>
  );
}

export default App;
