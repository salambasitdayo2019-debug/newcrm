import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { formatDateTime, formatNGN } from '../lib/format';
import { supabase } from '../lib/supabase';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';

const PAGE_SIZE = 25;

interface DeletedOrder {
  id: number;
  order_id: string;
  deleted_at: string;
  deletion_reason: 'manual' | 'automatic_test_cleanup';
  order_data: {
    order_number?: string;
    customer_name?: string;
    phone?: string;
    created_at?: string;
    total_price?: number | string;
    status?: string;
  };
  deleted_by_profile: { full_name: string } | null;
}

const SELECT =
  'id, order_id, deleted_at, deletion_reason, order_data, deleted_by_profile:profiles!deleted_orders_deleted_by_fkey(full_name)';

export default function DeletedOrders() {
  const [rows, setRows] = useState<DeletedOrder[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    const { data, count: total, error: loadError } = await supabase
      .from('deleted_orders')
      .select(SELECT, { count: 'exact' })
      .order('deleted_at', { ascending: false })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (id !== requestId.current) return;
    if (loadError) {
      setError(`Could not load deleted orders: ${loadError.message}`);
      setRows([]);
      setCount(0);
    } else {
      setError(null);
      setRows((data ?? []) as unknown as DeletedOrder[]);
      setCount(total ?? 0);
    }
    setLoading(false);
  }, [page]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const refreshTimer = useRef<number>();
  useOrdersRealtime(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => void load(), 300);
  });

  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <>
      <PageHeader title="Deleted Orders" subtitle="A permanent archive of orders deleted manually or by automatic test-order cleanup." />
      <div className="card mb-4 p-4">
        <p className="text-sm text-navy-500">{loading ? 'Loading…' : `${count.toLocaleString('en-NG')} archived order${count === 1 ? '' : 's'}`}</p>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-gray-100 bg-gray-50/60 text-xs text-navy-500">
            <tr>
              {['Order ID', 'Customer', 'Phone', 'Order total', 'Received', 'Deleted', 'Reason', 'Deleted by'].map((title) => (
                <th key={title} className="whitespace-nowrap px-4 py-3 font-medium">{title}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-navy-950">{row.order_data.order_number ?? '—'}</td>
                <td className="px-4 py-3">{row.order_data.customer_name ?? '—'}</td>
                <td className="whitespace-nowrap px-4 py-3">{row.order_data.phone ?? '—'}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatNGN(Number(row.order_data.total_price ?? 0))}</td>
                <td className="whitespace-nowrap px-4 py-3 text-navy-500">{row.order_data.created_at ? formatDateTime(row.order_data.created_at) : '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 text-navy-500">{formatDateTime(row.deleted_at)}</td>
                <td className="whitespace-nowrap px-4 py-3">{row.deletion_reason === 'automatic_test_cleanup' ? 'Automatic test cleanup' : 'Manual deletion'}</td>
                <td className="whitespace-nowrap px-4 py-3">{row.deleted_by_profile?.full_name ?? (row.deletion_reason === 'automatic_test_cleanup' ? 'System' : 'Unknown')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && rows.length === 0 && <div className="flex justify-center py-14 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        {!loading && rows.length === 0 && !error && <p className="px-6 py-14 text-center text-sm text-navy-500">No deleted orders have been archived yet.</p>}
      </div>

      {count > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <p className="text-navy-500">Page {page + 1} of {pages}</p>
          <div className="flex gap-2">
            <button className="btn-secondary px-3 py-2" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ChevronLeft className="h-4 w-4" />Previous</button>
            <button className="btn-secondary px-3 py-2" disabled={page + 1 >= pages} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </>
  );
}
