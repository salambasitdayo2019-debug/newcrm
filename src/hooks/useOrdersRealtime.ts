import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

export interface OrderChange {
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  id: string;
  orderNumber?: string;
}

/** Calls onChange whenever any order (or just the one with `orderId`) is inserted, updated, or deleted. */
export function useOrdersRealtime(onChange: (c: OrderChange) => void, orderId?: string) {
  const ref = useRef(onChange);
  ref.current = onChange;

  useEffect(() => {
    const channel = supabase
      .channel(`orders-${orderId ?? 'all'}-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', ...(orderId ? { filter: `id=eq.${orderId}` } : {}) },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const row = payload.old as { id: string };
            ref.current({ type: 'DELETE', id: row.id });
            return;
          }
          const row = payload.new as { id: string; order_number?: string };
          ref.current({ type: payload.eventType, id: row.id, orderNumber: row.order_number });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orderId]);
}
