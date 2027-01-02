import type { PdfTextItem, StatementColumn } from './pb-parser';

const headings: Partial<Record<StatementColumn, RegExp>> = {
  date: /^(date|txndate|trandate|transactiondate|postingdate)$/,
  valueDate: /^(valuedt|valuedate)$/,
  chequeNo: /^(?:(?:chq|cheque|chque)?(?:ref|reference)|chq|cheque|chque|transactionid|txnref|utr)(?:no|number|id)?$|^refno(?:cheque|chq)no$/,
  particulars: /^(description|details|narration|transactionremarks|remarks|particulars|transactionparticulars|transactiondetails|transactiondescription)$/,
  withdrawals: /^(withdrawals?|withdrawls?|debits?|moneyout|paidout|dr)(amt|amount)?(dr)?(inr|rs)?$/,
  deposits: /^(deposits?|credits?|moneyin|paidin|cr)(amt|amount)?(cr)?(inr|rs)?$/,
  amount: /^(transaction)?amount(inr|rs)?$/,
  drCr: /^(drcr|crdr|debitcredit|type)$/,
  balance: /^(balance|closingbalance|runningbalance)(inr|rs)?$/,
  serial: /^(sno|srno|slno|serialno|serialnumber)$/,
  branch: /^(branch|sol|brcode|branchcode)$/,
};

export const mappingLabels: Partial<Record<StatementColumn, string>> = {
  date: 'Transaction date', valueDate: 'Value date (review only)', chequeNo: 'Cheque / reference',
  particulars: 'Description', withdrawals: 'Money out', deposits: 'Money in', balance: 'Running balance',
  serial: 'Ignored', branch: 'Ignored',
};

const templates = [
  { name: 'HDFC Bank', signature: ['narration', 'chqrefno', 'value'], brand: /\bhdfc\b/i },
  { name: 'State Bank of India', signature: ['txndate', 'valuedate', 'description'], brand: /\b(sbi|state bank of india)\b/i },
  { name: 'ICICI Bank', signature: ['transactiondate', 'transactionremarks'], brand: /\bicici\b/i },
  { name: 'Axis Bank', signature: ['trandate', 'particulars', 'withdrawal'], brand: /\baxis bank\b/i },
  { name: 'Indian Bank', signature: ['date', 'particulars', 'withdrawal'], brand: /\bindian bank\b/i },
];

export type BankLayout = {
  name: string;
  columns: Map<StatementColumn, number>;
  labels: Map<StatementColumn, string>;
  bounds: Map<StatementColumn, [number, number]>;
  bankName: string;
};

export type StatementContext = { layout?: BankLayout };

export function identifyLayout(items: PdfTextItem[], title: string): BankLayout | undefined {
  const normalized = items.map(item => item.str.toLowerCase().replace(/[^a-z]/g, ''));
  const header = normalized.join('');
  if (!header.includes('balance') || !header.includes('date') || /bankname|tds|netamt/.test(header)) return;
  const columns = new Map<StatementColumn, number>();
  const labels = new Map<StatementColumn, string>();
  const bounds = new Map<StatementColumn, [number, number]>();
  // PDF text runs and OCR words can split a heading such as "Ref No / Cheque No".
  for (let i = 0; i < items.length; i++) {
    for (let end = Math.min(items.length, i + 6); end > i; end--) {
      const label = normalized.slice(i, end).join('');
      // Adjacent Debit and Credit columns are distinct, unlike a single "Dr/Cr" label.
      const key = (Object.keys(headings) as StatementColumn[]).find(k =>
        headings[k]!.test(label) && (k !== 'drCr' || end === i + 1 || normalized.includes('amount')));
      if (!key) continue;
      const start = items[i]!.transform[4]!;
      const last = items[end - 1]!;
      columns.set(key, (start + last.transform[4]! + (last.width ?? 0)) / 2);
      bounds.set(key, [start, last.transform[4]! + (last.width ?? 0)]);
      labels.set(key, items.slice(i, end).map(item => item.str).join(' '));
      i = end - 1;
      break;
    }
  }
  if (!columns.has('date') || !columns.has('particulars') || !columns.has('balance') ||
      !(columns.has('amount') || (columns.has('deposits') && columns.has('withdrawals')))) return;

  const profile = templates.find(template => template.brand.test(title) && template.signature.every(key => header.includes(key))) ??
    templates.find(template => template.name !== 'Indian Bank' && template.signature.every(key => header.includes(key)));
  return { name: profile?.name ?? 'General', columns, labels, bounds,
    bankName: profile?.brand.test(title) ? profile.name : '' };
}
