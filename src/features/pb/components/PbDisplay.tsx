'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Eye, EyeOff, Keyboard, Printer } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { formatStatementAmount } from '../lib/format';
import type { ParsedRow } from '../lib/pb-parser';

const Privacy = createContext(false);
const mask = () => '••••';
export function usePbAmounts() {
  const hidden = useContext(Privacy);
  return { hidden, money: hidden ? mask : formatStatementAmount };
}

export function PbDisplay({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey ||
          document.querySelector('[role="listbox"]') ||
          (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))) return;
      const key = event.key.toLowerCase();
      const dialogs = document.querySelectorAll('dialog[open]');
      if (dialogs.length && (dialogs.length !== 1 || !dialogs[0]?.querySelector('#pb-search-local') ||
          !(key === '/' || (event.altKey && event.shiftKey && key === 'h')))) return;
      if (event.altKey && event.shiftKey && key === 'h') setHidden(value => !value);
      else if (event.altKey && event.shiftKey && key === 'o') document.getElementById('pb-open')?.click();
      else if (!event.altKey && key === '/') {
        const search = document.getElementById('pb-search-local') ?? document.getElementById('pb-search-saved');
        search?.focus({ preventScroll: true });
        search?.scrollIntoView({ block: 'center' });
      } else if (!event.altKey && key === '?') setHelp(true);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  return (
    <Privacy.Provider value={hidden}>
      <PageHeader title="PassBook" description="Review and export without saving. Save sends the included transactions to your account. Closing the review keeps your draft until you leave or reload." descriptionMode="hover" actions={
        <div className="flex items-center gap-2">
          <Button variant="secondary" aria-pressed={hidden} aria-keyshortcuts="Alt+Shift+H" onClick={() => setHidden(value => !value)}>
            {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{hidden ? 'Show amounts' : 'Hide amounts'}
          </Button>
          <Button variant="secondary" size="iconLg" className="size-9!" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts" onClick={() => setHelp(true)}>
            <Keyboard size={18} />
          </Button>
        </div>
      } />
      {hidden && <p role="status" className="mb-3 text-xs text-muted-foreground">Amounts are hidden on screen and in print. Excel and CSV still include amounts.</p>}
      {help && <Dialog open title="PassBook shortcuts" onClose={() => setHelp(false)}>
        <dl className="divide-y divide-border text-sm">
          {[
            ['/', 'Search local rows or saved entries'],
            ['Alt + Shift + O', 'Open statement files'],
            ['Alt + Shift + H', 'Show or hide amounts'],
            ['Ctrl / ⌘ + P', 'Print local review, or saved entries if no review is open'],
            ['?', 'Show shortcuts'],
            ['Esc', 'Close a dialog'],
          ].map(([keys, action]) => <div key={keys} className="flex items-center justify-between gap-4 py-3">
            <dt>{action}</dt><dd><kbd className="rounded-md bg-muted px-2 py-1 text-xs whitespace-nowrap">{keys}</kbd></dd>
          </div>)}
        </dl>
      </Dialog>}
      {children}
    </Privacy.Provider>
  );
}

export function PbPrint({ source, rows, account }: {
  source: 'local' | 'saved'; rows: ParsedRow[]; account?: string;
}) {
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    const before = () => {
      const target = document.body.dataset.pbPrint ??
        (document.querySelector('[data-pb-report="local"]') ? 'local' : 'saved');
      if (target === source) flushSync(() => setPrinting(true));
    };
    const after = () => {
      delete document.body.dataset.pbPrint;
      setPrinting(false);
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, [source]);

  return <>
    <Button variant="secondary" size={source === 'saved' ? 'sm' : 'md'} data-pb-report={source} disabled={!rows.length} onClick={() => {
      document.body.dataset.pbPrint = source;
      window.print();
    }}>
      <Printer size={15} />{source === 'local' ? 'Print review' : 'Print saved'}
    </Button>
    {printing && createPortal(<StatementReport rows={rows}
      title={source === 'local' ? 'Local review' : account || 'All saved accounts'} />, document.body)}
  </>;
}

export function StatementReport({ rows, title }: { rows: ParsedRow[]; title: string }) {
  const { hidden, money } = usePbAmounts();
  const bank = rows[0]?.bankName;
  const singleBank = bank && rows.every(row => row.bankName === bank);
  let first = '', last = '', incoming = 0, outgoing = 0;
  for (const row of rows) {
    if (row.date && (!first || row.date < first)) first = row.date;
    if (row.date > last) last = row.date;
    incoming += Math.round(row.deposits * 100);
    outgoing += Math.round(row.withdrawals * 100);
  }
  return (
      <article className="pb-print">
        <header>
          <p>PassBook {singleBank && <> · {bank}</>}</p>
          <h1>{title}</h1>
          <p>{first}{last !== first && ` – ${last}`}{first && ' · '}
            {rows.length} {rows.length === 1 ? 'transaction' : 'transactions'}{hidden && ' · Amounts hidden'}</p>
          <dl>
            <div><dt>Money out (₹)</dt><dd>{money(outgoing / 100)}</dd></div>
            <div><dt>Money in (₹)</dt><dd>{money(incoming / 100)}</dd></div>
            <div><dt>Net flow (₹)</dt><dd>{money((incoming - outgoing) / 100)}</dd></div>
          </dl>
        </header>
        <table>
          <thead><tr><th>Date</th><th>Description</th><th>Money out</th><th>Money in</th><th>Balance</th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={index}>
            <td>{row.date}</td><td>{row.particulars}
              {!singleBank && row.bankName && <small>{row.bankName}</small>}
              {row.chequeNo && row.chequeNo !== '—' && <small>Ref. {row.chequeNo}</small>}
            </td>
            <td>{hidden || row.withdrawals ? money(row.withdrawals) : '—'}</td>
            <td>{hidden || row.deposits ? money(row.deposits) : '—'}</td>
            <td>{row.missingBalance ? '—' : money(row.balance)}</td>
          </tr>)}</tbody>
        </table>
      </article>
  );
}
