import { useEffect, useState, type FormEvent } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDateTime } from '../lib/format';
import { PageHeader } from '../components/PageHeader';

const statuses = ['Abandoned', 'Contacted', 'Follow-up Required', 'Recovered', 'Lost'] as const;

interface RecoveryRow {
  id: string;
  customer_name: string | null;
  phone: string | null;
  whatsapp_phone: string | null;
  staff_name: string;
  form_name: string;
  status: 'Active' | 'Abandoned' | 'Converted';
  recovery_status: typeof statuses[number];
  created_at: string;
  abandoned_at: string | null;
  updated_at: string;
}

export default function CartRecovery() {
  const [rows, setRows] = useState<RecoveryRow[]>([]);
  const [status, setStatus] = useState('');
  const [staff, setStaff] = useState('');
  const [form, setForm] = useState('');
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { error: processError } = await supabase.rpc('process_expired_checkouts');
    let q = supabase.from('checkout_sessions').select(
      'id, customer_name, phone, whatsapp_phone, staff_name, form_name, status, recovery_status, created_at, abandoned_at, updated_at',
    ).in('status', ['Abandoned', 'Converted']);
    if (status) q = q.eq('recovery_status', status);
    if (form) q = q.ilike('form_name', `%${form}%`);
    if (staff) q = q.ilike('staff_name', `%${staff}%`);
    const { data, error: loadError } = await q.order('updated_at', { ascending: false });
    setError(processError || loadError ? 'Could not refresh cart recovery records. Check your connection and try again.' : null);
    setRows((data ?? []) as RecoveryRow[]);
    setLoading(false);
  };

  useEffect(() => { void load(); }, [status, staff, form]);

  const update = async (e: FormEvent, row: RecoveryRow, next: string) => {
    e.preventDefault();
    const { error: updateError } = await supabase.rpc('update_checkout_recovery', {
      p_session_id: row.id,
      p_status: next,
      p_note: note[row.id] || null,
    });
    if (updateError) {
      setError('Could not update this recovery status. Try again.');
      return;
    }
    setNote((n) => ({ ...n, [row.id]: '' }));
    await load();
  };

  const abandoned = rows.filter((r) => r.recovery_status !== 'Recovered');
  const recovered = rows.filter((r) => r.recovery_status === 'Recovered').length;
  const lost = rows.filter((r) => r.recovery_status === 'Lost').length;
  const rate = abandoned.length + recovered === 0 ? 0 : Math.round((recovered / (abandoned.length + recovered)) * 100);

  return (
    <>
      <PageHeader title="Cart Recovery" subtitle="Follow up on incomplete customer checkouts." />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Abandoned', abandoned.length],
          ['Recovered', recovered],
          ['Lost', lost],
          ['Recovery rate', `${rate}%`],
        ].map(([label, value]) => (
          <div key={String(label)} className="card p-4">
            <p className="text-xs font-medium text-navy-500">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input" aria-label="Recovery status">
          <option value="">All recovery statuses</option>
          {statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
        <input value={staff} onChange={(e) => setStaff(e.target.value)} className="input" placeholder="Filter by staff" />
        <input value={form} onChange={(e) => setForm(e.target.value)} className="input" placeholder="Filter by form name" />
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}
      {loading ? (
        <p className="card p-8 text-center text-sm text-navy-500">Loading checkouts...</p>
      ) : rows.length === 0 ? (
        <p className="card p-8 text-center text-sm text-navy-500">No cart recovery records match these filters.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-navy-950">{row.customer_name || 'Unknown customer'}</p>
                  <p className="text-sm text-navy-500">{row.phone || 'No phone saved'}</p>
                  <p className="mt-1 text-xs text-navy-400">{row.staff_name} · {row.form_name}</p>
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">{row.recovery_status}</span>
              </div>
              <p className="mt-2 text-xs text-navy-400">
                Started {formatDateTime(row.created_at)}{row.abandoned_at ? ` · Abandoned ${formatDateTime(row.abandoned_at)}` : ''}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_auto]">
                <select
                  className="input"
                  value={row.recovery_status}
                  onChange={(e) => void update({ preventDefault: () => undefined } as FormEvent, row, e.target.value)}
                >
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
                <input
                  className="input"
                  value={note[row.id] || ''}
                  onChange={(e) => setNote((n) => ({ ...n, [row.id]: e.target.value }))}
                  placeholder="Recovery note (optional)"
                />
                <div className="flex gap-2">
                  {row.phone && <a className="btn-secondary px-3 py-2" href={`tel:${row.phone}`}><Phone className="h-4 w-4" /></a>}
                  {(row.whatsapp_phone || row.phone) && (
                    <a className="btn-secondary px-3 py-2" target="_blank" rel="noreferrer" href={`https://wa.me/${(row.whatsapp_phone || row.phone || '').replace(/\D/g, '')}`}>
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
