import { useMemo, useState } from 'react';
import { ArrowRightLeft, ChevronRight, Repeat2, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePbAmounts } from './PbDisplay';
import { Dialog } from '@/components/ui/dialog';
import { SelectInput, TextInput } from '@/components/ui/form-controls';
import { formatStatementAmount } from '../lib/format';
import { analyzeStatements, monthSummary, priorMonth, type InsightRow } from '../lib/pb-insights';
import { categories } from '../lib/pb-review';

const currency = (paise: number) => '₹' + formatStatementAmount(paise / 100);
const monthLabel = (month: string) => new Date(month + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
const select = 'h-8! min-w-0 px-2! text-xs!';
const tile = 'rounded-xl border border-border bg-surface p-3 text-left hover:border-accent focus-visible:outline-accent motion-safe:transition-colors cursor-pointer';

export function PbInsights({ rows, source }: { rows: InsightRow[]; source: 'Local' | 'Saved' }) {
  const { hidden } = usePbAmounts();
  const [rules, setRules] = useState(new Map<string, string>());
  const [selected, setSelected] = useState('');
  const [limit, setLimit] = useState('');
  const [detail, setDetail] = useState('');
  const analysis = useMemo(() => analyzeStatements(rows, rules), [rows, rules]);
  if (hidden || !analysis.months.length) return null;
  const month = analysis.months.includes(selected) ? selected : analysis.months[0]!;
  const previous = priorMonth(month);
  const before = monthSummary(analysis, previous);
  const { totals, entries, categories: breakdown } = monthSummary(analysis, month);
  const difference = totals.Spending - before.totals.Spending;
  const budget = Math.round(Number(limit) * 100);
  const recurring = entries.filter(t => t.recurring);
  const unusual = entries.filter(t => t.unusual);
  const matches = detail === 'Possible recurring charges' ? recurring : detail === 'Unusual spending' ? unusual :
    entries.filter(t => t.kind === detail || (t.kind === 'Spending' && 'Category · ' + t.category === detail));
  const net = totals.Income + totals.Refunds - totals.Spending;

  return (
    <section aria-label={source + ' monthly insights'} className="grid min-w-0 gap-4 rounded-2xl border border-border bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold"><TrendingUp size={16} className="text-accent" />{source} monthly insights</h3>
          <p className="mt-1 text-xs text-muted-foreground">Based on matching rows across all pages. Months may be partial.</p>
        </div>
        <SelectInput aria-label={source + ' insights month'} className={select} value={month} onChange={event => setSelected(event.target.value)}>
          {analysis.months.map(key => <option key={key} value={key}>{monthLabel(key)}</option>)}
        </SelectInput>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(['Income', 'Spending', 'Refunds', 'Transfers'] as const).map(kind =>
          <button key={kind} className={tile} onClick={() => setDetail(kind)}>
            <span className="flex items-center justify-between text-xs text-muted-foreground">{kind}<ChevronRight size={13} /></span>
            <span className="mt-1 block text-sm font-semibold break-all tabular-nums sm:text-base">{currency(totals[kind])}</span>
          </button>)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Spending by category</h4>
          {!breakdown.length && <p className="text-xs text-muted-foreground">No spending this month.</p>}
          {breakdown.map(([name, amount]) =>
            <button key={name} onClick={() => setDetail('Category · ' + name)} className="block w-full cursor-pointer rounded p-1 text-xs hover:bg-muted">
              <span className="flex justify-between gap-2"><span>{name}</span><span>{currency(amount)}</span></span>
              <span className="mt-1.5 block h-1.5 rounded-full bg-muted">
                <span className="block h-full rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-300"
                  style={{ width: amount * 100 / (totals.Spending || 1) + '%' }} />
              </span>
            </button>)}
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-surface p-3 text-xs">
          <p className="flex flex-wrap justify-between gap-1 font-medium"><span>Net after refunds</span><span className={net < 0 ? 'text-danger' : 'text-success'}>{currency(net)}</span></p>
          <p className="text-muted-foreground">
            {before.entries.length ? 'Spending ' + (difference === 0 ? 'unchanged' : currency(Math.abs(difference)) + (difference > 0 ? ' higher' : ' lower')) + ' vs ' + monthLabel(previous) + ' (' + currency(before.totals.Spending) + ').'
              : 'No matching entries for ' + monthLabel(previous) + '.'}
          </p>
          <label className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            Monthly spending limit
            <TextInput type="number" className="max-w-36 h-8! text-xs!" placeholder="₹ Optional" min="0" step="0.01"
              value={limit} onChange={event => setLimit(event.target.value)} />
          </label>
          {budget > 0 && <div aria-live="polite">
            <div className="mb-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className={'h-full rounded-full motion-safe:transition-[width] ' + (budget < totals.Spending ? 'bg-danger' : 'bg-success')}
                style={{ width: Math.min(100, totals.Spending * 100 / budget) + '%' }} />
            </div>
            {currency(Math.abs(budget - totals.Spending))} {budget < totals.Spending ? 'over limit' : 'remaining'} before refunds
          </div>}
          {budget < 0 && <p role="alert" className="text-danger">Enter a positive limit.</p>}
          <p className="text-muted-foreground">Transfers include both directions and are excluded from income, spending and net.</p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className={tile} onClick={() => setDetail('Possible recurring charges')}>
          <span className="flex items-center gap-2 text-sm font-medium"><Repeat2 size={16} />Possible recurring charges · {recurring.length}</span>
          <span className="text-xs text-muted-foreground">Same merchant and amount, 25–35 days apart in adjacent months.</span>
        </button>
        <button className={tile} onClick={() => setDetail('Unusual spending')}>
          <span className="flex items-center gap-2 text-sm font-medium"><TrendingUp size={16} />Unusual spending · {unusual.length}</span>
          <span className="text-xs text-muted-foreground">{analysis.sampleSize < 5 ? 'Needs five matching expenses.' :
            'At least 3× the median expense of ' + currency(analysis.median) + ' across matching months.'}</span>
        </button>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-accent">Merchant rules · {rules.size}</summary>
        <p className="my-2 text-muted-foreground">Rules apply to these insights only until you leave the page. Matching ignores long payment references. Original rows and exports stay unchanged.</p>
        <form className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setRules(current => new Map(current).set(String(data.get('merchant')), String(data.get('category'))));
        }}>
          <SelectInput name="merchant" className={select} aria-label="Merchant and direction" required defaultValue="">
            <option value="" disabled>Choose merchant and direction</option>
            {analysis.merchants.map(name => <option key={name} value={name}>{name}</option>)}
          </SelectInput>
          <SelectInput name="category" className={select} aria-label="Rule category" required defaultValue="">
            <option value="" disabled>Category</option>
            {categories.map(name => <option key={name} value={name}>{name}</option>)}
          </SelectInput>
          <Button type="submit" size="sm" className="h-8!">Apply rule</Button>
        </form>
        {[...rules].map(([key, value]) => <div key={key} className="mt-2 flex flex-wrap items-center gap-2 break-all">
          {key}<ArrowRightLeft size={12} />{value}
          <Button size="sm" variant="secondary" onClick={() => setRules(current => {
            const next = new Map(current);
            next.delete(key);
            return next;
          })}>Remove</Button>
        </div>)}
      </details>
      {detail && <Dialog open onClose={() => setDetail('')} title={detail} description={monthLabel(month) + ' · ' + matches.length + ' transactions'}>
        {!matches.length && <p className="text-sm">No matches for this month.</p>}
        <ul className="divide-y divide-border">
          {matches.map(({ row, amount, category }, i) => <li key={i} className="flex items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 break-words">{row.particulars}
              <p className="text-xs text-muted-foreground">{row.date} · {category}</p>
            </div>
            <span className="shrink-0 font-medium tabular-nums">{row.drCr === 'DR' ? '−' : '+'}{currency(amount)}</span>
          </li>)}
        </ul>
      </Dialog>}
    </section>
  );
}
