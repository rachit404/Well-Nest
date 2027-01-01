import { parsePdfPageItems, parsePdfStatementText } from './pb-parser';

// Word 97–2003 stores the main text in pieces indexed by the CLX in the table stream.
export function wordText(word: Uint8Array, table: Uint8Array) {
  const header = new DataView(word.buffer, word.byteOffset, word.byteLength);
  const view = new DataView(table.buffer, table.byteOffset, table.byteLength);
  const length = header.getUint32(76, true);
  let pos = header.getUint32(418, true);
  while (table[pos] === 1) pos += 3 + view.getUint16(pos + 1, true);
  if (table[pos] !== 2) throw new Error('Missing document text');
  const count = (view.getUint32(pos + 1, true) - 4) / 12;
  pos += 5;
  if (!Number.isInteger(count) || count < 1 || pos + count * 12 + 4 > table.length || length > 5_000_000) {
    throw new Error('Invalid document size');
  }
  const parts: string[] = [];
  let offset = 0;
  for (let i = 0; i < count && offset < length; i++) {
    const end = Math.min(length, view.getUint32(pos + (i + 1) * 4, true));
    const fc = view.getUint32(pos + (count + 1) * 4 + 8 * i + 2, true);
    const compressed = Boolean(fc & 0x40000000);
    const start = compressed ? (fc & 0x3fffffff) / 2 : fc;
    const limit = start + (end - offset) * (compressed ? 1 : 2);
    if (end < offset || limit > word.length) throw new Error('Invalid document text');
    parts.push(new TextDecoder(compressed ? 'windows-1252' : 'utf-16le').decode(word.subarray(start, limit)));
    offset = end;
  }
  return parts.join('');
}

export function parseWordTable(lines: string[][], name: string) {
  // Reuse the statement parser with cell indices standing in for PDF coordinates.
  const items = lines.flatMap((cells, y) => cells.map((str, x) => ({
    str, transform: [1, 0, 0, 1, x, -10 * y],
  })));
  return parsePdfPageItems(items, name, 1, '').map(row => ({ ...row, sourcePage: null }));
}

export async function readWordStatement(file: File, signal: AbortSignal) {
  const { CFB } = await import('xlsx');
  signal.throwIfAborted();
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const archive = CFB.read(data, { type: 'array' });
  const stream = (name: string): Uint8Array => CFB.find(archive, name)?.content;
  const xml = stream('/word/document.xml');
  if (xml) {
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml');
    const elements = (node: Document | Element, tag: string) => Array.from(node.getElementsByTagNameNS('*', tag));
    const content = (node: Element) => elements(node, 't').map(t => t.textContent).join('').trim();
    const tables = elements(doc, 'tbl');
    if (tables.length) {
      return tables.flatMap(table => parseWordTable(elements(table, 'tr').map(row =>
        elements(row, 'tc').map(content)), file.name));
    }
    return parsePdfStatementText(elements(doc, 'p').map(content).join('\n'), file.name);
  }
  const word = stream('/WordDocument');
  if (!word || (word[11]! & 1)) throw new Error('Choose an unlocked DOC or DOCX file.');
  const text = wordText(word, stream(word[11]! & 2 ? '/1Table' : '/0Table'));
  if (text.includes('\x07')) {
    // A blank debit or credit cell also produces two adjacent cell markers.
    // Use the header width to distinguish empty cells from row endings.
    const cells = text.split('\x07').map(cell => cell.trim());
    const width = cells.indexOf('');
    if (width < 2) throw new Error('Missing column headings');
    const lines: string[][] = [];
    for (let start = 0; start + width <= cells.length; start += width + 1) {
      lines.push(cells.slice(start, start + width));
    }
    return parseWordTable(lines, file.name);
  }
  return parsePdfStatementText(text.replace(/\r/g, '\n'), file.name);
}
