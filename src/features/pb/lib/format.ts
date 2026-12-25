/** Formats a whole-rupee statement amount for display (e.g. 1250 -> "1,250.00"). */
export function formatStatementAmount(value: number): string {
  return new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
