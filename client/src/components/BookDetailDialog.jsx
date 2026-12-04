import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Rating,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AutoStoriesRoundedIcon from "@mui/icons-material/AutoStoriesRounded";
import { getBook, getBookCollection } from "../api";
import BookCard from "./BookCard";
import BookCover from "./BookCover";

const numberFormat = new Intl.NumberFormat("en-US");
const collectionLabels = {
  reviews: "Reader reviews",
  similar: "Similar reads",
  recommendations: "Readers also loved",
};

function CollectionContent({ items, loading, error, onOpenBook, collection }) {
  if (loading) {
    return <div className="detail-loading"><CircularProgress size={26} /></div>;
  }
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!items.length) {
    return <div className="empty-state"><AutoStoriesRoundedIcon /><p>No {collectionLabels[collection].toLowerCase()} to show yet.</p></div>;
  }
  if (collection === "reviews") {
    return (
      <Stack spacing={1.5} className="review-list">
        {items.map((review) => (
          <Box className="review-card" key={review.review_id}>
            <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
              <Rating value={Number(review.rating) || 0} readOnly size="small" />
              <Typography variant="caption" color="text.secondary">
                {numberFormat.format(review.engagement_score || 0)} helpful votes & comments
              </Typography>
            </Stack>
            <Typography className="review-copy">{review.review_text}</Typography>
            <Typography variant="caption" color="text.secondary">
              {review.review_date ? new Date(review.review_date).toLocaleDateString() : "Blurb reader"}
            </Typography>
          </Box>
        ))}
      </Stack>
    );
  }
  return (
    <div className="detail-book-grid">
      {items.map((book) => (
        <BookCard
          key={book.book_id}
          book={book}
          onClick={onOpenBook}
          secondaryText={collection === "recommendations"
            ? `${numberFormat.format(book.shared_readers)} readers liked both`
            : undefined}
        />
      ))}
    </div>
  );
}

export default function BookDetailDialog({ book, onClose, onOpenBook }) {
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [collections, setCollections] = useState(() => Object.fromEntries(
    Object.keys(collectionLabels).map((collection) => [
      collection,
      { items: [], loading: true, error: "" },
    ]),
  ));
  const [activeCollection, setActiveCollection] = useState("reviews");

  useEffect(() => {
    if (!book) return undefined;
    let active = true;

    getBook(book.book_id)
      .then((result) => { if (active) setDetail(result); })
      .catch((error) => { if (active) setDetailError(error.message); });

    ["reviews", "similar", "recommendations"].forEach((collection) => {
      getBookCollection(book.book_id, collection)
        .then((items) => {
          if (active) setCollections((previous) => ({
            ...previous,
            [collection]: { items, loading: false, error: "" },
          }));
        })
        .catch((error) => {
          if (active) setCollections((previous) => ({
            ...previous,
            [collection]: { items: [], loading: false, error: error.message },
          }));
        });
      setCollections((previous) => ({
        ...previous,
        [collection]: { items: [], loading: true, error: "" },
      }));
    });

    return () => { active = false; };
  }, [book]);

  const selected = collections[activeCollection] || { items: [], loading: true, error: "" };

  return (
    <Dialog open={Boolean(book)} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogContent className="detail-dialog">
        <IconButton className="dialog-close" onClick={onClose} aria-label="Close book details">
          <CloseRoundedIcon />
        </IconButton>
        {book && (
          <>
            <div className="detail-heading">
              <BookCover book={detail || book} className="detail-cover" />
              <div className="detail-intro">
                <span className="eyebrow">THE BLURB EDITION · #{book.book_id}</span>
                <Typography variant="h4" className="detail-title">{detail?.title || book.title}</Typography>
                <Typography className="detail-author">{detail?.authors || book.authors || "Author not listed"}</Typography>
                <Stack direction="row" spacing={1} className="detail-rating" sx={{ alignItems: "center" }}>
                  <Rating value={Number(detail?.average_rating ?? book.average_rating) || 0} precision={0.1} readOnly />
                  <Typography fontWeight={700}>
                    {Number(detail?.average_rating ?? book.average_rating)
                      ? Number(detail?.average_rating ?? book.average_rating).toFixed(2)
                      : "Not rated"}
                  </Typography>
                </Stack>
                <div className="detail-facts">
                  {[
                    ["Published", detail?.publication_year],
                    ["Pages", detail?.num_pages],
                    ["Format", detail?.format],
                    ["Ratings", detail?.ratings_count != null ? numberFormat.format(detail.ratings_count) : null],
                  ].filter(([, value]) => value).map(([label, value]) => (
                    <div className="detail-fact" key={label}>
                      <span>{label}</span><strong>{value}</strong>
                    </div>
                  ))}
                </div>
                {detail?.genres?.length > 0 && (
                  <Stack direction="row" className="detail-genres" sx={{ flexWrap: "wrap", gap: 0.75 }}>
                    {detail.genres.map((genre) => <Chip key={genre} label={genre} size="small" />)}
                  </Stack>
                )}
              </div>
            </div>
            {detailError && <Alert severity="error" className="detail-alert">{detailError}</Alert>}
            <div className="detail-data-note">
              <AutoStoriesRoundedIcon fontSize="small" />
              <span>Goodreads dataset details. Blurb does not include book descriptions or original cover art.</span>
            </div>
            <Tabs
              className="detail-tabs"
              value={activeCollection}
              onChange={(_event, value) => setActiveCollection(value)}
              variant="scrollable"
              scrollButtons="auto"
            >
              {Object.entries(collectionLabels).map(([key, label]) => (
                <Tab key={key} value={key} label={label} />
              ))}
            </Tabs>
            <CollectionContent
              items={selected.items}
              loading={selected.loading}
              error={selected.error}
              collection={activeCollection}
              onOpenBook={onOpenBook}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
