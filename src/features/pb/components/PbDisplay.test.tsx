import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { StatementReport } from './PbDisplay';

const row = {
  date: '2026-10-29', bankName: 'Test Bank', particulars: 'Sample payment', chequeNo: '',
  withdrawals: 10.01, deposits: 0, balance: 400, amount: 10.01, netAmount: 10.01,
  drCr: 'DR' as const, tds: 0, sourceFileName: null, sourcePage: null,
};

it('prints every matching row, one bank label and totals across pages in any sort order', () => {
  const rows = Array.from({ length: 176 }, () => row);
  rows[50] = { ...row, date: '2026-09-01', chequeNo: '000123' };
  const html = renderToStaticMarkup(<StatementReport rows={rows} title="Review" />);
  expect(html.match(/Sample payment/g)).toHaveLength(176);
  expect(html.match(/Test Bank/g)).toHaveLength(1);
  expect(html).toContain('2026-09-01 – 2026-10-29');
  expect(html).toContain('Ref. 000123');
  expect(html).toContain('<dd>-1,761.76</dd>');
});

it('keeps each bank alongside its transaction in a mixed report', () => {
  const rows = [row, { ...row, bankName: 'Second Bank', withdrawals: 0, deposits: 20 }];
  const html = renderToStaticMarkup(<StatementReport rows={rows} title="Review" />);
  expect(html).toContain('<small>Test Bank</small>');
  expect(html).toContain('<small>Second Bank</small>');
  expect(html).toContain('<dd>9.99</dd>');
});
