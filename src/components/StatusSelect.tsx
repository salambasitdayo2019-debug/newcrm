import { ORDER_STATUSES, type OrderStatus } from '../lib/types';
import { STATUS_META } from '../lib/status';

export function StatusBadge({ status }: { status: OrderStatus }) {
  const m = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${m.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

/** Coloured dropdown: changing it saves immediately through onChange. */
export function StatusSelect({ value, onChange, disabled }: { value: OrderStatus; onChange: (s: OrderStatus) => void; disabled?: boolean }) {
  return (
    <select
      aria-label="Order status"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as OrderStatus)}
      className={`cursor-pointer rounded-full border py-1 pl-2.5 pr-7 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:cursor-wait disabled:opacity-60 ${STATUS_META[value].pill}`}
    >
      {ORDER_STATUSES.map((s) => (
        <option key={s} value={s}>{STATUS_META[s].label}</option>
      ))}
    </select>
  );
}
