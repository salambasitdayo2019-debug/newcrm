import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateTime, formatNGN } from '../lib/format';
import { normalizeNgPhone } from '../lib/nigeria';
import type { CustomerSummary, OrderStatus } from '../lib/types';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';
import { PageHeader } from '../components/PageHeader';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusSelect';

const PAGE_SIZE = 25;

interface PastOrder {
  id: string; order_number: string; created_at: string; package_name: string | null; quantity: number;
  total_price: number; status: OrderStatus; products: { name: string } | null;
}

export default function Customers() {
  const [rows, setRows] = useState<CustomerSummary[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<CustomerSummary | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = window.setTimeout(() => { setDebounced(search); setPage(0); }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    let q = supabase.from('customers_summary').select('*', { count: 'exact' });
    const term = debounced.replace(/[,()%*\\]/g, ' ').trim();
    if (term) {
      const clauses = [`full_name.ilike.%${term}%`, `phone.ilike.%${term}%`];
      if (term.replace(/\D/g, '').length >= 4) clauses.push(`phone.ilike.%${normalizeNgPhone(term)}%`);
      q = q.or(clauses.join(','));
    }
    const { data, count: total, error: err } = await q
      .order('last_order_at', { ascending: false, nullsFirst: false })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (id !== reqId.current) return;
    setError(!!err);
    setRows((data ?? []) as unknown as CustomerSummary[]);
    setCount(total ?? 0);
    setLoading(false);
  }, [debounced, page]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const timer = useRef<number>();
  useOrdersRealtime(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void load(), 400);
  });

  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <>
      <PageHeader title="Customers" subtitle="Customers are grouped automatically by phone number." />

      <div className="card mb-4 p-3 sm:p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
          <input aria-label="Search customers" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9" />
        </div>
        <p className="mt-3 text-sm text-navy-500">{loading ? 'Loading…' : `${count.toLocaleString('en-NG')} customer${count === 1 ? '' : 's'}`}</p>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">Could not load customers. Try again.</p>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-gray-100 bg-gray-50/60 text-xs text-navy-500">
            <tr>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 text-right font-medium">Orders</th>
              <th className="px-4 py-3 text-right font-medium">Total ordered</th>
              <th className="px-4 py-3 font-medium">Most recent order</th>
              <th className="px-4 py-3"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50/60">
                <td className="px-4 py-3 font-medium text-navy-950">{c.full_name}</td>
                <td className="whitespace-nowrap px-4 py-3">{c.phone}</td>
                <td className="px-4 py-3 text-right">{c.total_orders}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatNGN(c.total_amount)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-navy-500">{c.last_order_at ? formatDateTime(c.last_order_at) : '—'}</td>
                <td className="px-4 py-3 text-right"><button className="btn-secondary px-3 py-1.5 text-xs" onClick={() => setOpen(c)}>Purchases</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && rows.length === 0 && <div className="flex justify-center py-14 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {!loading && rows.length === 0 && (
          <p className="px-6 py-14 text-center text-sm text-navy-500">{debounced ? 'No customers match your search.' : 'No customers yet. They are added automatically when an order comes in.'}</p>
        )}
      </div>
      <p className="mt-3 text-xs text-navy-400">“Total ordered” excludes cancelled orders.</p>

      {count > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <p className="text-navy-500">Page {page + 1} of {pages}</p>
          <div className="flex gap-2">
            <button className="btn-secondary px-3 py-2" disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" />Previous</button>
            <button className="btn-secondary px-3 py-2" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      {open && <PurchasesDialog customer={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function PurchasesDialog({ customer, onClose }: { customer: CustomerSummary; onClose: () => void }) {
  const [orders, setOrders] = useState<PastOrder[] | null>(null);

  useEffect(() => {
    supabase
      .from('orders')
      .select('id, order_number, created_at, package_name, quantity, total_price, status, products(name)')
      .eq('customer_id', customer.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setOrders((data ?? []) as unknown as PastOrder[]));
  }, [customer.id]);

  return (
    <Modal title={customer.full_name} onClose={onClose} wide>
      <p className="-mt-3 mb-4 text-sm text-navy-500">
        {customer.phone}{customer.alternative_phone ? ` · ${customer.alternative_phone}` : ''} · {customer.total_orders} order{customer.total_orders === 1 ? '' : 's'} · {formatNGN(customer.delivered_amount)} delivered
      </p>
      {!orders && <div className="flex justify-center py-8 text-navy-500"><Loader2 className="h-5 w-5 animate-spin" /></div>}
      <ul className="divide-y divide-gray-100">
        {orders?.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <Link to={`/orders/${o.id}`} className="font-semibold text-navy-950 hover:text-brand-600">{o.order_number}</Link>
              <p className="text-sm text-navy-700">{o.products?.name} · {o.package_name} × {o.quantity}</p>
              <p className="text-xs text-navy-500">{formatDateTime(o.created_at)}</p>
            </div>
            <div className="text-right">
              <p className="font-semibold">{formatNGN(o.total_price)}</p>
              <StatusBadge status={o.status} />
            </div>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
