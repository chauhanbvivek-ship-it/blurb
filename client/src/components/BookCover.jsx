const coverStyles = ["sunrise", "orchid", "ocean", "citrus", "midnight"];

export default function BookCover({ book, className = "" }) {
  const numericId = Number(book?.book_id) || 0;
  const style = coverStyles[Math.abs(numericId) % coverStyles.length];

  return (
    <div className={`book-cover cover-${style} ${className}`} aria-hidden="true">
      <span className="cover-kicker">BLURB  ·  GRAPHIC STORIES</span>
      <div className="cover-art">
        <span className="cover-orb" />
        <span className="cover-orbit cover-orbit-one" />
        <span className="cover-orbit cover-orbit-two" />
        <span className="cover-spark">✳</span>
      </div>
      <div className="cover-title">{book?.title || "A story awaits"}</div>
      <div className="cover-rule" />
      <div className="cover-author">{book?.authors || book?.top_genre || "A BLURB PICK"}</div>
    </div>
  );
}
