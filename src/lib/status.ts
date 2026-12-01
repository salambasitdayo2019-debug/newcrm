import type { OrderStatus } from './types';

export const STATUS_META: Record<OrderStatus, { label: string; pill: string; dot: string }> = {
  unconfirmed: { label: 'Unconfirmed', pill: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  confirmed: { label: 'Confirmed', pill: 'bg-blue-50 text-blue-800 border-blue-200', dot: 'bg-blue-500' },
  in_process: { label: 'In Process', pill: 'bg-violet-50 text-violet-800 border-violet-200', dot: 'bg-violet-500' },
  delivered: { label: 'Delivered', pill: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  cancelled: { label: 'Cancelled', pill: 'bg-red-50 text-red-800 border-red-200', dot: 'bg-red-500' },
};

export const statusLabel = (s: string | null) => (s && s in STATUS_META ? STATUS_META[s as OrderStatus].label : s ?? '');
