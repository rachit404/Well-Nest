export function pbExcelFilename(entries: readonly { date: string }[], now = new Date()) {
  const dates = entries.map(entry => entry.date).sort();
  const first = dates[0] ?? now.toISOString().slice(0, 10);
  const last = dates.at(-1);
  return 'PB-' + first + (last && last !== first ? '_to_' + last : '') + '.xlsx';
}
