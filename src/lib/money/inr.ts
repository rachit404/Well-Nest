/**
 * Money is stored as integer paise. Parsing uses string arithmetic so no
 * floating-point value is ever produced for a stored amount.
 */
const RUPEE_INPUT_PATTERN = /^(\d{1,9})(?:\.(\d{1,2}))?$/;

export function parseRupeesToPaise(input: string): number | null {
  const match = RUPEE_INPUT_PATTERN.exec(input.trim().replaceAll(',', ''));
  if (!match) return null;

  const [, whole, fraction = ''] = match;
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function paiseToRupeesInput(paise: number): string {
  const rupees = Math.trunc(paise / 100);
  const remainder = Math.abs(paise % 100);
  return remainder === 0 ? String(rupees) : `${rupees}.${String(remainder).padStart(2, '0')}`;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Display-only conversion. Stored values stay in paise. */
export function formatPaise(paise: number): string {
  return inrFormatter.format(paise / 100);
}
