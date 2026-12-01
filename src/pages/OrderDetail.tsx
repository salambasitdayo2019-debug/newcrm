import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Pencil } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateTime, formatNGN } from '../lib/format';
import { NIGERIAN_STATES, isValidNgPhone } from '../lib/nigeria';
import { statusLabel } from '../lib/status';
import type { OrderRow, OrderStatus } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';
import { StatusBadge, StatusSelect } from '../components/StatusSelect';
import { Spinner } from '../components/Guards';

interface HistoryRow { id: string; previous_status: string | null; new_status: string; changed_at: string; profiles: { full_name: string } | null }
interface ActivityRow { id: string; action: string; old_values: Record<string, unknown> | null; new_values: Record<string, unknown> | null; created_at: string; profiles: { full_name: string } | null }
interface InternalNoteRow { id: string; note: string; created_at: string; profiles: { full_name: string } | null }

const SELECT =
  'id, order_number, created_at, updated_at, customer_name, phone, alternative_phone, whatsapp_phone, email, delivery_note, delivery_option, delivery_date, staff_id, form_id, staff_name, form_name, state, city, delivery_address, quantity, unit_price, total_price, status, notes, package_name, product_id, last_updated_by, products(name), updater:profiles!orders_last_updated_by_fkey(full_name)';

const FIELD_LABELS: Record<string, string> = {
  customer_name: 'Customer name', phone: 'Phone', alternative_phone: 'Alternative phone', state: 'State', city: 'City',
  delivery_address: 'Delivery address', quantity: 'Quantity', unit_price: 'Unit price', total_price: 'Total price', status: 'Status', notes: 'Notes',
};

const show = (key: string, v: unknown) => {
  if (v === null || v === undefined || v === '') return 'empty';
  if (key === 'unit_price' || key === 'total_price') return formatNGN(v as number);
  if (key === 'status') return statusLabel(v as string);
  return String(v);
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-xs font-medium text-navy-500">{label}</dt><dd className="mt-1 text-sm font-medium text-navy-950">{children}</dd></div>;
}

export default function OrderDetail() {
  const { id = '' } = useParams();
  const { isAdmin } = useAuth();
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [internalNotes, setInternalNotes] = useState<InternalNoteRow[]>([]);
  const [internalNote, setInternalNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [editing, setEditing] = useState(false);
  const [stale, setStale] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', alt: '', state: '', city: '', address: '', quantity: '1', unitPrice: '0', notes: '' });
  const editingRef = useRef(false);
  editingRef.current = editing;

  const fill = (o: OrderRow) =>
    setF({ name: o.customer_name, phone: o.phone, alt: o.alternative_phone ?? '', state: o.state, city: o.city, address: o.delivery_address, quantity: String(o.quantity), unitPrice: String(Number(o.unit_price)), notes: o.notes ?? '' });

  const load = useCallback(async (opts?: { keepForm?: boolean }) => {
    const [o, h, a, n] = await Promise.all([
      supabase.from('orders').select(SELECT).eq('id', id).maybeSingle(),
      supabase.from('order_status_history').select('id, previous_status, new_status, changed_at, profiles(full_name)').eq('order_id', id).order('changed_at', { ascending: false }),
      supabase.from('order_activity_log').select('id, action, old_values, new_values, created_at, profiles(full_name)').eq('order_id', id).order('created_at', { ascending: false }),
      supabase.from('order_internal_notes').select('id, note, created_at, profiles(full_name)').eq('order_id', id).order('created_at', { ascending: false }),
    ]);
    if (!o.data) return setState('missing');
    const row = o.data as unknown as OrderRow;
    setOrder(row);
    setHistory((h.data ?? []) as unknown as HistoryRow[]);
    setActivity((a.data ?? []) as unknown as ActivityRow[]);
    setInternalNotes((n.data ?? []) as unknown as InternalNoteRow[]);
    if (!opts?.keepForm) fill(row);
    setState('ready');
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useOrdersRealtime(() => {
    if (editingRef.current) {
      setStale(true);
      void load({ keepForm: true });
    } else {
      void load();
    }
  }, id);

  const changeStatus = async (next: OrderStatus) => {
    if (!order || next === order.status) return;
    const prev = order.status;
    setOrder({ ...order, status: next });
    const { error: err } = await supabase.from('orders').update({ status: next }).eq('id', id);
    if (err) {
      setOrder((o) => (o ? { ...o, status: prev } : o));
      setError('Could not change the status. Try again.');
    } else {
      setError(null);
      void load({ keepForm: editingRef.current });
    }
  };

  const addInternalNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!internalNote.trim() || savingNote) return;
    setSavingNote(true);
    const { error: err } = await supabase.from('order_internal_notes').insert({
      order_id: id,
      note: internalNote.trim(),
    });
    setSavingNote(false);
    if (err) return setError(err.message);
    setInternalNote('');
    await load();
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const qty = Number(f.quantity);
    const price = Number(f.unitPrice);
    if (f.name.trim().length < 2) return setError('Enter the customer name.');
    if (!isValidNgPhone(f.phone)) return setError('Enter a valid phone number, e.g. 08012345678.');
    if (f.alt.trim() && !isValidNgPhone(f.alt)) return setError('Enter a valid alternative phone number.');
    if (!f.state) return setError('Choose a state.');
    if (f.city.trim().length < 2) return setError('Enter the city.');
    if (f.address.trim().length < 5) return setError('Enter the full delivery address.');
    if (!Number.isInteger(qty) || qty < 1 || qty > 1000) return setError('Quantity must be a whole number from 1 to 1,000.');
    if (isAdmin && !(price >= 0)) return setError('Enter a valid unit price.');

    setSaving(true);
    const patch: Record<string, unknown> = {
      customer_name: f.name.trim(), phone: f.phone.trim(), alternative_phone: f.alt.trim() || null, state: f.state,
      city: f.city.trim(), delivery_address: f.address.trim(), quantity: qty, notes: f.notes.trim() || null,
    };
    if (isAdmin) patch.unit_price = price; // the database ignores this for non-admins
    const { data, error: err } = await supabase.from('orders').update(patch).eq('id', id).select('id');
    setSaving(false);
    if (err) return setError(err.message);
    if (!data?.length) return setError('Your changes were not saved. Your account may no longer have access.');
    setEditing(false);
    setStale(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    void load();
  };

  if (state === 'loading') return <Spinner />;
  if (state === 'missing' || !order) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="font-semibold text-navy-950">Order not found</p>
        <Link to="/orders" className="btn-primary mt-4">Back to orders</Link>
      </div>
    );
  }

  const liveTotal = (Number(f.quantity) || 0) * (isAdmin ? Number(f.unitPrice) || 0 : Number(order.unit_price));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));
  const stateOptions = NIGERIAN_STATES.includes(f.state) || !f.state ? NIGERIAN_STATES : [f.state, ...NIGERIAN_STATES];

  return (
    <>
      <Link to="/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-500 hover:text-navy-900"><ArrowLeft className="h-4 w-4" />All orders</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-950">{order.order_number}</h1>
          <p className="mt-1 text-sm text-navy-500">Received {formatDateTime(order.created_at)}</p>
          <p className="text-sm text-navy-500">Last edited by <span className="font-medium text-navy-700">{order.updater?.full_name ?? 'nobody yet'}</span>{order.last_updated_by && <> · {formatDateTime(order.updated_at)}</>}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusSelect value={order.status} onChange={(s) => void changeStatus(s)} />
          {!editing && <button className="btn-primary" onClick={() => { fill(order); setEditing(true); setStale(false); setError(null); }}><Pencil className="h-4 w-4" />Edit order</button>}
        </div>
      </div>

      {saved && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">Order saved.</p>}
      {stale && <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">Someone else just changed this order. Saving will overwrite their changes to the fields you edited.</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={save} className="card p-5 sm:p-6 lg:col-span-2">
          <h2 className="mb-5 font-semibold text-navy-950">Order details</h2>

          {!editing ? (
            <dl className="grid gap-5 sm:grid-cols-2">
              <Field label="Customer name">{order.customer_name}</Field>
              <Field label="Current status"><StatusBadge status={order.status} /></Field>
              <Field label="Phone number"><a href={`tel:${order.phone}`} className="text-brand-600">{order.phone}</a></Field>
              <Field label="Alternative phone">{order.alternative_phone ?? '—'}</Field>
              <Field label="WhatsApp number">{order.whatsapp_phone ? <a href={`https://wa.me/${order.whatsapp_phone.replace(/\D/g, '')}`} className="text-brand-600">{order.whatsapp_phone}</a> : '—'}</Field>
              <Field label="Email address">{order.email ? <a href={`mailto:${order.email}`} className="text-brand-600">{order.email}</a> : '—'}</Field>
              <Field label="Product">{order.products?.name}</Field>
              <Field label="Package">{order.package_name ?? '—'}</Field>
              <Field label="Staff member">{order.staff_name ?? '—'}</Field>
              <Field label="Order form">{order.form_name ?? '—'}</Field>
              <Field label="Quantity">{order.quantity}</Field>
              <Field label="Unit price">{formatNGN(order.unit_price)}</Field>
              <Field label="Total price"><span className="text-base font-bold">{formatNGN(order.total_price)}</span></Field>
              <Field label="State">{order.state}</Field>
              <Field label="City">{order.city}</Field>
              <div className="sm:col-span-2"><Field label="Full delivery address"><span className="whitespace-pre-line">{order.delivery_address}</span></Field></div>
              <Field label="Preferred delivery">{order.delivery_option ?? '—'}{order.delivery_date ? ` · ${order.delivery_date}` : ''}</Field>
              <div className="sm:col-span-2"><Field label="Delivery note"><span className="whitespace-pre-line">{order.delivery_note ?? '—'}</span></Field></div>
              <div className="sm:col-span-2"><Field label="Customer notes"><span className="whitespace-pre-line">{order.notes ?? '—'}</span></Field></div>
            </dl>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label htmlFor="e-name" className="label">Customer name</label><input id="e-name" value={f.name} onChange={set('name')} className="input" /></div>
              <div><label htmlFor="e-phone" className="label">Phone number</label><input id="e-phone" type="tel" value={f.phone} onChange={set('phone')} className="input" /></div>
              <div><label htmlFor="e-alt" className="label">Alternative phone</label><input id="e-alt" type="tel" value={f.alt} onChange={set('alt')} className="input" /></div>
              <div><label htmlFor="e-state" className="label">State</label><select id="e-state" value={f.state} onChange={set('state')} className="input">{stateOptions.map((s) => <option key={s}>{s}</option>)}</select></div>
              <div><label htmlFor="e-city" className="label">City</label><input id="e-city" value={f.city} onChange={set('city')} className="input" /></div>
              <div className="sm:col-span-2"><label htmlFor="e-addr" className="label">Full delivery address</label><textarea id="e-addr" rows={3} value={f.address} onChange={set('address')} className="input" /></div>
              <div><label htmlFor="e-qty" className="label">Quantity</label><input id="e-qty" inputMode="numeric" value={f.quantity} onChange={set('quantity')} className="input" /></div>
              <div>
                <label htmlFor="e-price" className="label">Unit price (₦)</label>
                <input id="e-price" inputMode="decimal" value={isAdmin ? f.unitPrice : String(Number(order.unit_price))} onChange={set('unitPrice')} disabled={!isAdmin} className="input disabled:bg-gray-50 disabled:text-navy-500" />
                {!isAdmin && <p className="mt-1 text-xs text-navy-500">Only an admin can change the price.</p>}
              </div>
              <div className="sm:col-span-2"><label htmlFor="e-notes" className="label">Notes</label><textarea id="e-notes" rows={2} maxLength={500} value={f.notes} onChange={set('notes')} className="input" /></div>
              <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 sm:col-span-2">
                <span className="text-sm text-navy-500">New total</span><span className="text-lg font-bold">{formatNGN(liveTotal)}</span>
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" className="btn-secondary" onClick={() => { setEditing(false); setStale(false); setError(null); }}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Save changes</button>
              </div>
            </div>
          )}
        </form>

        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-semibold text-navy-950">Status history</h2>
            <ol className="space-y-4">
              {history.map((h) => (
                <li key={h.id} className="text-sm">
                  <p className="font-medium text-navy-950">{h.previous_status ? `${statusLabel(h.previous_status)} → ${statusLabel(h.new_status)}` : `Submitted as ${statusLabel(h.new_status)}`}</p>
                  <p className="text-xs text-navy-500">{h.profiles?.full_name ?? 'Customer form'} · {formatDateTime(h.changed_at)}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-semibold text-navy-950">Activity log</h2>
            <ol className="space-y-4">
              {activity.map((a) => {
                const keys = Object.keys(a.new_values ?? {}).filter((k) => k in FIELD_LABELS);
                return (
                  <li key={a.id} className="text-sm">
                    {a.action === 'order_submitted' ? (
                      <p className="font-medium text-navy-950">Order submitted through the order form</p>
                    ) : (
                      <ul className="space-y-0.5">
                        {keys.map((k) => (
                          <li key={k} className="text-navy-700"><span className="font-medium text-navy-950">{FIELD_LABELS[k]}</span>: {show(k, a.old_values?.[k])} → {show(k, a.new_values?.[k])}</li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-0.5 text-xs text-navy-500">{a.profiles?.full_name ?? 'System'} · {formatDateTime(a.created_at)}</p>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 font-semibold text-navy-950">Internal notes</h2>
            <form onSubmit={addInternalNote} className="mb-4">
              <p className="mb-2 text-xs text-navy-500">Visible to staff and admins only.</p>
              <textarea aria-label="Internal note" value={internalNote} onChange={(e) => setInternalNote(e.target.value)} rows={3} maxLength={1000} className="input" placeholder="Add a private note..." />
              <button type="submit" className="btn-primary mt-2" disabled={!internalNote.trim() || savingNote}>
                {savingNote && <Loader2 className="h-4 w-4 animate-spin" />}
                {savingNote ? 'Saving note...' : 'Save note'}
              </button>
            </form>
            <ol className="space-y-4">
              {internalNotes.map((n) => (
                <li key={n.id} className="rounded-xl bg-gray-50 p-3 text-sm">
                  <p className="whitespace-pre-line text-navy-700">{n.note}</p>
                  <p className="mt-1 text-xs text-navy-400">{n.profiles?.full_name ?? 'Unknown'} · {formatDateTime(n.created_at)}</p>
                </li>
              ))}
              {internalNotes.length === 0 && <li className="text-sm text-navy-400">No internal notes yet.</li>}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
