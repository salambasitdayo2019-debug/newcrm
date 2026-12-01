import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { formatNGN } from '../lib/format';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';
import type { OrderStats } from '../lib/types';

const cards: { key: keyof OrderStats; label: string; money?: boolean; accent: string }[] = [
  { key: 'total', label: 'Total Orders', accent: 'bg-navy-900' },
  { key: 'today', label: 'Orders Today', accent: 'bg-brand-500' },
  { key: 'unconfirmed', label: 'Unconfirmed', accent: 'bg-amber-500' },
  { key: 'confirmed', label: 'Confirmed', accent: 'bg-blue-500' },
  { key: 'in_process', label: 'In Process', accent: 'bg-violet-500' },
  { key: 'delivered', label: 'Delivered', accent: 'bg-emerald-500' },
  { key: 'cancelled', label: 'Cancelled', accent: 'bg-red-500' },
  { key: 'delivered_revenue', label: 'Delivered Revenue', money: true, accent: 'bg-emerald-600' },
];

export default function StatsCards() {
  const [stats, setStats] = useState<OrderStats | null>(null);
  const timer = useRef<number>();

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('get_visible_order_stats');
    if (data) setStats(data as OrderStats);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useOrdersRealtime(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void load(), 300);
  });

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {cards.map((c) => (
        <div key={c.key} className={`card p-4 sm:p-5 ${c.money ? 'col-span-2 sm:col-span-1' : ''}`}>
          <div className="flex items-center gap-2 text-xs font-medium text-navy-500 sm:text-sm">
            <span className={`h-2 w-2 rounded-full ${c.accent}`} />
            {c.label}
          </div>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-navy-950">
            {stats ? (c.money ? formatNGN(stats[c.key]) : stats[c.key].toLocaleString('en-NG')) : <span className="inline-block h-7 w-16 animate-pulse rounded bg-gray-100" />}
          </p>
        </div>
      ))}
    </div>
  );
}
