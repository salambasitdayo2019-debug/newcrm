import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateTime, formatNGN } from '../lib/format';
import { ORDER_STATUSES, type ReportData } from '../lib/types';
import { STATUS_META } from '../lib/status';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';
import { PageHeader } from '../components/PageHeader';

type Bucket = 'day' | 'week' | 'month';
type Preset = 'today' | '7' | '30' | 'month' | 'custom';

const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());
const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const rangeFor = (p: Exclude<Preset, 'custom'>): [string, string] => {
  const t = lagosToday();
  if (p === 'today') return [t, t];
  if (p === '7') return [shift(t, -6), t];
  if (p === '30') return [shift(t, -29), t];
  return [`${t.slice(0, 7)}-01`, t];
};
const labelFor = (iso: string, bucket: Bucket) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return bucket === 'month'
    ? new Intl.DateTimeFormat('en-NG', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(d)
    : new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
};

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Today' }, { id: '7', label: 'Last 7 days' }, { id: '30', label: 'Last 30 days' },
  { id: 'month', label: 'This month' }, { id: 'custom', label: 'Custom' },
];

export default function Reports() {
  const [preset, setPreset] = useState<Preset>('30');
  const [[from, to], setRange] = useState<[string, string]>(rangeFor('30'));
  const [bucket, setBucket] = useState<Bucket>('day');
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue');
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    if (!from || !to || to < from) return;
    const id = ++reqId.current;
    const { data: d, error: err } = await supabase.rpc('get_reports', { p_from: from, p_to: to, p_bucket: bucket });
    if (id !== reqId.current) return;
    if (err) setError(err.message);
    else { setError(null); setData(d as ReportData); }
    setLoading(false);
  }, [from, to, bucket]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const timer = useRef<number>();
  useOrdersRealtime(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void load(), 500);
  });

  const pick = (p: Preset) => {
    setPreset(p);
    if (p !== 'custom') setRange(rangeFor(p));
  };

  const s = data?.summary;
  const series = data?.series ?? [];
  const max = Math.max(1, ...series.map((x) => Number(metric === 'revenue' ? x.revenue : x.orders)));
  const labelStep = Math.max(1, Math.ceil(series.length / 10));
  const maxBest = Math.max(1, ...(data?.best_sellers ?? []).map((b) => Number(b.revenue)));

  const summaryCards: { label: string; value: string; accent?: string }[] = s
    ? [
        { label: 'Total orders', value: s.total.toLocaleString('en-NG') },
        { label: 'Delivered', value: s.delivered.toLocaleString('en-NG'), accent: 'text-emerald-700' },
        { label: 'Unconfirmed', value: s.unconfirmed.toLocaleString('en-NG') },
        { label: 'Confirmed', value: s.confirmed.toLocaleString('en-NG') },
        { label: 'In process', value: s.in_process.toLocaleString('en-NG') },
        { label: 'Cancelled', value: s.cancelled.toLocaleString('en-NG') },
        { label: 'Delivered revenue', value: formatNGN(s.delivered_revenue), accent: 'text-emerald-700' },
        { label: 'Still in the pipeline', value: formatNGN(s.pending_value) },
      ]
    : [];

  return (
    <>
      <PageHeader title="Reports & Analytics" subtitle="Revenue counts delivered orders only. Dates are when the order was received (Lagos time)." />

      <div className="card mb-6 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button key={p.id} onClick={() => pick(p.id)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${preset === p.id ? 'bg-brand-500 text-white' : 'bg-gray-100 text-navy-700 hover:bg-gray-200'}`}>{p.label}</button>
          ))}
          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label="From date" type="date" value={from} max={to} onChange={(e) => setRange([e.target.value, to])} className="input w-auto" />
              <span className="text-navy-400">to</span>
              <input aria-label="To date" type="date" value={to} min={from} max={lagosToday()} onChange={(e) => setRange([from, e.target.value])} className="input w-auto" />
            </div>
          )}
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}
      {loading && !data && <div className="flex justify-center py-20 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}

      {data && s && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {summaryCards.map((c) => (
              <div key={c.label} className="card p-4 sm:p-5">
                <p className="text-xs font-medium text-navy-500 sm:text-sm">{c.label}</p>
                <p className={`mt-2 truncate text-xl font-bold tracking-tight sm:text-2xl ${c.accent ?? 'text-navy-950'}`}>{c.value}</p>
              </div>
            ))}
          </div>

          {/* Sales over time */}
          <section className="card mb-6 p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-navy-950">{bucket === 'day' ? 'Daily' : bucket === 'week' ? 'Weekly' : 'Monthly'} {metric === 'revenue' ? 'delivered revenue' : 'orders received'}</h2>
              <div className="flex flex-wrap gap-2">
                <Segmented value={metric} onChange={setMetric} options={[['revenue', 'Revenue'], ['orders', 'Orders']]} />
                <Segmented value={bucket} onChange={setBucket} options={[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly']]} />
              </div>
            </div>
            {series.length > 0 && series.every((x) => Number(x.orders) === 0) ? (
              <p className="py-10 text-center text-sm text-navy-500">No orders in this period.</p>
            ) : (
              <div className="overflow-x-auto pb-2">
                <div className="flex h-56 items-end gap-1" style={{ minWidth: Math.min(series.length * 14, 2000) }}>
                  {series.map((x) => {
                    const v = Number(metric === 'revenue' ? x.revenue : x.orders);
                    return (
                      <div key={x.period} className="group relative flex h-full min-w-[10px] flex-1 flex-col justify-end" title={`${labelFor(x.period, bucket)}: ${metric === 'revenue' ? formatNGN(v) : `${v} orders`}`}>
                        <div className={`w-full rounded-t ${v > 0 ? 'bg-brand-500 group-hover:bg-brand-700' : 'bg-gray-100'}`} style={{ height: `${v > 0 ? Math.max(3, (v / max) * 100) : 1.5}%` }} />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-1" style={{ minWidth: Math.min(series.length * 14, 2000) }}>
                  {series.map((x, i) => (
                    <div key={x.period} className="min-w-[10px] flex-1 overflow-visible whitespace-nowrap text-[10px] text-navy-400">{i % labelStep === 0 ? labelFor(x.period, bucket) : ''}</div>
                  ))}
                </div>
              </div>
            )}
            <p className="mt-2 text-xs text-navy-400">Peak: {metric === 'revenue' ? formatNGN(max === 1 ? 0 : max) : max === 1 ? 0 : max}{metric === 'revenue' ? ' delivered' : ' orders'} in one {bucket}.</p>
          </section>

          <div className="mb-6 grid gap-6 lg:grid-cols-2">
            {/* Status distribution */}
            <section className="card p-5 sm:p-6">
              <h2 className="mb-4 font-semibold text-navy-950">Orders by status</h2>
              {s.total === 0 ? <p className="py-6 text-center text-sm text-navy-500">No orders in this period.</p> : (
                <>
                  <div className="flex h-3 overflow-hidden rounded-full bg-gray-100" role="img" aria-label="Order status distribution">
                    {ORDER_STATUSES.map((k) => s[k] > 0 && <div key={k} className={STATUS_META[k].dot} style={{ width: `${(s[k] / s.total) * 100}%` }} />)}
                  </div>
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {ORDER_STATUSES.map((k) => (
                      <li key={k} className="flex items-center justify-between">
                        <span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${STATUS_META[k].dot}`} />{STATUS_META[k].label}</span>
                        <span className="font-semibold">{s[k]} <span className="font-normal text-navy-400">({Math.round((s[k] / s.total) * 100)}%)</span></span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {/* Best sellers */}
            <section className="card p-5 sm:p-6">
              <h2 className="mb-4 font-semibold text-navy-950">Best-selling products</h2>
              {data.best_sellers.length === 0 ? <p className="py-6 text-center text-sm text-navy-500">No orders in this period.</p> : (
                <ul className="space-y-4">
                  {data.best_sellers.map((b) => (
                    <li key={b.name}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium text-navy-950">{b.name}</span>
                        <span className="font-semibold">{formatNGN(b.revenue)}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(Number(b.revenue) / maxBest) * 100}%` }} /></div>
                      <p className="mt-1 text-xs text-navy-500">{b.orders} order{b.orders === 1 ? '' : 's'} · {b.units} unit{b.units === 1 ? '' : 's'} · {b.delivered} delivered</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Staff activity */}
          <section className="card overflow-x-auto">
            <h2 className="p-5 pb-3 font-semibold text-navy-950 sm:px-6">Staff activity</h2>
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-y border-gray-100 bg-gray-50/60 text-xs text-navy-500">
                <tr>
                  <th className="px-5 py-3 font-medium sm:px-6">Team member</th>
                  <th className="px-4 py-3 text-right font-medium">Status changes</th>
                  <th className="px-4 py-3 text-right font-medium">Order edits</th>
                  <th className="px-5 py-3 font-medium sm:px-6">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.staff.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 sm:px-6"><span className="font-medium text-navy-950">{m.full_name}</span> <span className="text-xs capitalize text-navy-400">{m.role}{m.is_active ? '' : ' · deactivated'}</span></td>
                    <td className="px-4 py-3 text-right font-semibold">{m.status_changes}</td>
                    <td className="px-4 py-3 text-right font-semibold">{m.edits}</td>
                    <td className="px-5 py-3 text-navy-500 sm:px-6">{m.last_active ? formatDateTime(m.last_active) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-xs font-semibold">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)} className={`rounded-md px-3 py-1.5 transition-colors ${value === v ? 'bg-white text-navy-950 shadow-sm' : 'text-navy-500 hover:text-navy-900'}`}>{label}</button>
      ))}
    </div>
  );
}
