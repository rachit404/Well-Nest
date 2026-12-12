export function PlaceholderBanner() {
  return (
    <p role="note" className="border-b border-border bg-muted px-4 py-2 text-center text-sm text-muted-foreground">
      Sample data. Finance, tasks and wardrobe records are placeholders held in memory until MongoDB is connected, and
      they reset when the development server restarts.
    </p>
  );
}
