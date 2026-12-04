import { Box, Card, CardActionArea, CardContent, Rating, Stack, Typography } from "@mui/material";
import ArrowOutwardRoundedIcon from "@mui/icons-material/ArrowOutwardRounded";
import BookCover from "./BookCover";

const numberFormat = new Intl.NumberFormat("en-US");

export default function BookCard({ book, onClick, badge, secondaryText }) {
  return (
    <Card className="book-card" elevation={0}>
      <CardActionArea onClick={() => onClick(book)} aria-label={`View ${book.title}`}>
        <Box className="book-card-cover-wrap">
          <BookCover book={book} />
          {badge && <span className="book-card-badge">{badge}</span>}
          <span className="book-card-open"><ArrowOutwardRoundedIcon fontSize="small" /></span>
        </Box>
        <CardContent className="book-card-content">
          <Typography className="book-card-title" variant="subtitle1">{book.title}</Typography>
          <Typography className="book-card-author" variant="body2">
            {secondaryText || book.authors || book.top_genre || "Graphic novel"}
          </Typography>
          <Stack className="book-card-meta" direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
            <Rating value={Number(book.average_rating) || 0} precision={0.1} readOnly size="small" />
            <Typography variant="caption" className="rating-number">
              {Number(book.average_rating) ? Number(book.average_rating).toFixed(1) : "—"}
            </Typography>
            {book.ratings_count != null && (
              <Typography variant="caption" className="rating-count">
                · {numberFormat.format(book.ratings_count)} ratings
              </Typography>
            )}
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
