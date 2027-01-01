export function pbExcelFilename(entries: readonly { date: string }[], now = new Date()) {
  let first = entries[0]?.date ?? now.toISOString().slice(0, 10);
  let last = first;
  for (const { date } of entries) {
    if (date < first) first = date;
    if (date > last) last = date;
  }
  return 'PB-' + first + (last && last !== first ? '_to_' + last : '') + '.xlsx';
}
