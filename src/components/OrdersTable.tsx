import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, ChevronLeft, ChevronRight, Eye, Loader2, Search, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateTime, formatNGN } from '../lib/format';
import { normalizeNgPhone } from '../lib/nigeria';
import { ORDER_STATUSES, type OrderRow, type OrderStatus } from '../lib/types';
import { STATUS_META } from '../lib/status';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';
import { StatusSelect } from './StatusSelect';
import { useAuth } from '../context/AuthContext';

const PAGE_SIZE = 25;
const SELECT =
  'id, order_number, created_at, updated_at, customer_name, phone, alternative_phone, whatsapp_phone, email, delivery_note, delivery_option, delivery_date, staff_id, form_id, staff_name, form_name, state, city, delivery_address, quantity, unit_price, total_price, status, notes, package_name, product_id, last_updated_by, products(name), updater:profiles!orders_last_updated_by_fkey(full_name)';

interface StaffFilter { id: string; full_name: string }
interface FormFilter { id: string; form_name: string; created_by: string | null }

// Lagos is UTC+1 all year (no daylight saving)
const dayStart = (d: string) => `${d}T00:00:00+01:00`;
const dayEnd = (d: string) => `${d}T23:59:59.999+01:00`;

export default function OrdersTable() {
  const { isAdmin, profile } = useAuth();
  const [rows, setRows] = useState<OrderRow[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [staffOptions, setStaffOptions] = useState<StaffFilter[]>([]);
  const [formOptions, setFormOptions] = useState<FormFilter[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleting, setDeleting] = useState(false);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [product, setProduct] = useState('');
  const [staff, setStaff] = useState('');
  const [form, setForm] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [page, setPage] = useState(0);
  const reqId = useRef(0);

  useEffect(() => {
    supabase.from('products').select('id, name').order('name').then(({ data }) => setProducts(data ?? []));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    Promise.all([
      supabase.from('profiles').select('id, full_name').in('role', ['admin', 'staff']).order('full_name'),
      supabase.from('order_forms').select('id, form_name, created_by').order('form_name'),
    ]).then(([staffResult, formResult]) => {
      if (staffResult.error || formResult.error) {
        setError('Could not load staff and form filters. Check your connection and try again.');
        return;
      }
      setStaffOptions((staffResult.data ?? []) as StaffFilter[]);
      setFormOptions((formResult.data ?? []) as FormFilter[]);
    });
  }, [isAdmin]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebounced(search);
      setPage(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    let q = supabase.from('orders').select(SELECT, { count: 'exact' });
    if (!isAdmin) {
      if (!profile) {
        setError('Could not verify your staff account. Sign in again and retry.');
        setLoading(false);
        return;
      }
      q = q.eq('staff_id', profile.id);
    }

    const term = debounced.replace(/[,()%*\\]/g, ' ').trim();
    if (term) {
      const clauses = [`customer_name.ilike.%${term}%`, `order_number.ilike.%${term}%`, `phone.ilike.%${term}%`];
      const digits = term.replace(/\D/g, '');
      if (digits.length >= 4) clauses.push(`phone.ilike.%${normalizeNgPhone(term)}%`);
      q = q.or(clauses.join(','));
    }
    if (isAdmin && staff) q = q.eq('staff_id', staff);
    if (isAdmin && form) q = q.eq('form_id', form);
    if (product) q = q.eq('product_id', product);
    if (status) q = q.eq('status', status);
    if (from) q = q.gte('created_at', dayStart(from));
    if (to) q = q.lte('created_at', dayEnd(to));

    const { data, count: total, error: err } = await q
      .order('created_at', { ascending: !newestFirst })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

    if (id !== reqId.current) return; // a newer request superseded this one
    if (err) {
      setError(`Could not load orders: ${err.message}`);
      setLoading(false);
      return;
    }
    setError(null);
    setRows((data ?? []) as unknown as OrderRow[]);
    setCount(total ?? 0);
    setLoading(false);
  }, [debounced, product, staff, form, status, from, to, newestFirst, page, isAdmin, profile]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const timer = useRef<number>();
  useOrdersRealtime(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void load(), 300);
  });

  const changeStatus = async (row: OrderRow, next: OrderStatus) => {
    if (next === row.status) return;
    setSavingId(row.id);
    setRows((r) => r.map((x) => (x.id === row.id ? { ...x, status: next } : x))); // optimistic
    const { error: err } = await supabase.from('orders').update({ status: next }).eq('id', row.id);
    setSavingId(null);
    if (err) {
      setRows((r) => r.map((x) => (x.id === row.id ? { ...x, status: row.status } : x)));
      setError(`Could not update ${row.order_number}. Try again.`);
    }
  };

  const deleteSelected = async () => {
    const ids = [...selectedIds];
    if (!ids.length || deleting || !window.confirm(`Permanently delete ${ids.length} selected order${ids.length === 1 ? '' : 's'}? This cannot be undone.`)) return;
    setDeleting(true);
    const { data, error: err } = await supabase.from('orders').delete().in('id', ids).select('id');
    setDeleting(false);
    if (err) {
      setError(`Could not delete the selected orders: ${err.message}`);
      return;
    }

    const deletedIds = new Set((data ?? []).map((row) => row.id));
    if (deletedIds.size === 0) {
      setError('No selected orders were deleted. They may have already been removed or your account may not have permission.');
      return;
    }
    setRows((current) => current.filter((row) => !deletedIds.has(row.id)));
    setCount((current) => Math.max(0, current - deletedIds.size));
    setSelectedIds((current) => new Set([...current].filter((id) => !deletedIds.has(id))));
    setError(deletedIds.size === ids.length ? null : `Deleted ${deletedIds.size} of ${ids.length} selected orders. Some orders may already have been removed.`);
  };

  const pageIds = rows.map((row) => row.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const togglePageSelection = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };
  const toggleSelection = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = !!(debounced || product || (isAdmin && (staff || form)) || status || from || to);
  const clear = () => {
    setSearch(''); setDebounced(''); setProduct(''); setStaff(''); setForm(''); setStatus(''); setFrom(''); setTo(''); setPage(0);
  };
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };

  return (
    <section>
      {/* Filters */}
      <div className="card mb-4 p-3 sm:p-4">
        <div className={`grid gap-3 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-8' : 'lg:grid-cols-6'}`}>
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
            <input
              aria-label="Search orders"
              placeholder="Search name, phone or order ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9"
            />
          </div>
          <select aria-label="Filter by product" value={product} onChange={(e) => reset(setProduct)(e.target.value)} className="input">
            <option value="">All products</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {isAdmin && (
            <>
              <select aria-label="Filter by staff member" value={staff} onChange={(e) => { reset(setStaff)(e.target.value); setForm(''); }} className="input">
                <option value="">All staff members</option>
                {staffOptions.map((person) => <option key={person.id} value={person.id}>{person.full_name}</option>)}
              </select>
              <select aria-label="Filter by order form" value={form} onChange={(e) => reset(setForm)(e.target.value)} className="input">
                <option value="">All forms</option>
                {formOptions.filter((item) => !staff || item.created_by === staff).map((item) => <option key={item.id} value={item.id}>{item.form_name}</option>)}
              </select>
            </>
          )}
          <select aria-label="Filter by status" value={status} onChange={(e) => reset(setStatus)(e.target.value)} className="input">
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </select>
          <input aria-label="From date" type="date" value={from} max={to || undefined} onChange={(e) => reset(setFrom)(e.target.value)} className="input" />
          <input aria-label="To date" type="date" value={to} min={from || undefined} onChange={(e) => reset(setTo)(e.target.value)} className="input" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-navy-500">{loading ? 'Loading…' : `${count.toLocaleString('en-NG')} order${count === 1 ? '' : 's'}${filtered ? ' match' : ''}`}</p>
          <div className="flex items-center gap-2">
            {isAdmin && selectedIds.size > 0 && (
              <button onClick={() => void deleteSelected()} disabled={deleting} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete selected ({selectedIds.size})
              </button>
            )}
            {filtered && <button onClick={clear} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-navy-500 hover:bg-gray-100"><X className="h-4 w-4" />Clear filters</button>}
            <button onClick={() => { setNewestFirst((v) => !v); setPage(0); }} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 font-medium text-navy-700 hover:bg-gray-50">
              <ArrowDownUp className="h-4 w-4" />{newestFirst ? 'Newest first' : 'Oldest first'}
            </button>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}

      {/* Desktop table */}
      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[1280px] text-left text-sm">
          <thead className="border-b border-gray-100 bg-gray-50/60 text-xs text-navy-500">
            <tr>
              {isAdmin && <th className="w-10 px-4 py-3"><input type="checkbox" aria-label="Select all orders on this page" checked={allPageSelected} onChange={togglePageSelection} /></th>}
              {[
                'Order ID', 'Received', 'Customer', 'Phone', 'Product',
                ...(isAdmin ? ['Staff member', 'Order form'] : []),
                'Qty', 'Unit price', 'Total', 'State', 'Delivery address', 'Status', 'Updated by', '',
              ].map((h, i) => (
                <th key={i} className="whitespace-nowrap px-4 py-3 font-medium">{h || <span className="sr-only">Action</span>}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-gray-50/60">
                {isAdmin && <td className="px-4 py-3"><input type="checkbox" aria-label={`Select order ${o.order_number}`} checked={selectedIds.has(o.id)} onChange={() => toggleSelection(o.id)} /></td>}
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-navy-950"><Link to={`/orders/${o.id}`} className="hover:text-brand-600">{o.order_number}</Link></td>
                <td className="whitespace-nowrap px-4 py-3 text-navy-500">{formatDateTime(o.created_at)}</td>
                <td className="px-4 py-3 font-medium">{o.customer_name}</td>
                <td className="whitespace-nowrap px-4 py-3">{o.phone}</td>
                <td className="px-4 py-3">{o.products?.name}{o.package_name && <span className="block text-xs text-navy-400">{o.package_name}</span>}</td>
                {isAdmin && (
                  <>
                    <td className="whitespace-nowrap px-4 py-3">{o.staff_name ?? '—'}</td>
                    <td className="px-4 py-3">{o.form_name ?? '—'}</td>
                  </>
                )}
                <td className="px-4 py-3">{o.quantity}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatNGN(o.unit_price)}</td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold">{formatNGN(o.total_price)}</td>
                <td className="whitespace-nowrap px-4 py-3">{o.state}</td>
                <td className="max-w-[220px] px-4 py-3"><span className="line-clamp-2 text-navy-500" title={o.delivery_address}>{o.delivery_address}</span></td>
                <td className="px-4 py-3"><StatusSelect value={o.status} onChange={(s) => void changeStatus(o, s)} disabled={savingId === o.id} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-navy-500">{o.updater?.full_name ?? '—'}</td>
                <td className="px-4 py-3"><Link to={`/orders/${o.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-gray-50"><Eye className="h-3.5 w-3.5" />View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && rows.length === 0 && <div className="flex justify-center py-14 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {!loading && rows.length === 0 && <Empty filtered={filtered} />}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {rows.map((o) => (
          <div key={o.id} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                {isAdmin && <label className="mb-2 inline-flex items-center gap-2 text-xs font-medium text-navy-500"><input type="checkbox" aria-label={`Select order ${o.order_number}`} checked={selectedIds.has(o.id)} onChange={() => toggleSelection(o.id)} />Select order</label>}
                <Link to={`/orders/${o.id}`} className="font-semibold text-navy-950">{o.order_number}</Link>
                <p className="text-xs text-navy-500">{formatDateTime(o.created_at)}</p>
              </div>
              <StatusSelect value={o.status} onChange={(s) => void changeStatus(o, s)} disabled={savingId === o.id} />
            </div>
            <p className="mt-3 font-medium">{o.customer_name}</p>
            <a href={`tel:${o.phone}`} className="text-sm text-brand-600">{o.phone}</a>
            <p className="mt-2 text-sm text-navy-700">{o.products?.name} · {o.package_name} × {o.quantity}</p>
            {isAdmin && <p className="mt-1 text-xs text-navy-500">{o.staff_name ?? 'Unknown staff'} · {o.form_name ?? 'Unknown form'}</p>}
            <p className="mt-1 text-xs text-navy-500">{o.state} · {o.delivery_address}</p>
            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3">
              <span className="font-bold">{formatNGN(o.total_price)}</span>
              <Link to={`/orders/${o.id}`} className="btn-secondary px-3 py-1.5 text-xs"><Eye className="h-3.5 w-3.5" />View / edit</Link>
            </div>
          </div>
        ))}
        {loading && rows.length === 0 && <div className="flex justify-center py-14 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {!loading && rows.length === 0 && <div className="card"><Empty filtered={filtered} /></div>}
      </div>

      {count > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <p className="text-navy-500">Page {page + 1} of {pages}</p>
          <div className="flex gap-2">
            <button className="btn-secondary px-3 py-2" disabled={page === 0} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" />Previous</button>
            <button className="btn-secondary px-3 py-2" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </section>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  return (
    <p className="px-6 py-14 text-center text-sm text-navy-500">
      {filtered ? 'No orders match these filters.' : 'No orders yet. Orders appear here as soon as a customer submits one of your order forms.'}
    </p>
  );
}
