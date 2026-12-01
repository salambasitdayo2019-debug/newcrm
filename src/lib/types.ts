export type Role = 'admin' | 'staff';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export const ORDER_STATUSES = ['unconfirmed', 'confirmed', 'in_process', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Product {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product_packages?: ProductPackage[];
}

export interface ProductPackage {
  id: string;
  product_id: string;
  package_name: string;
  price: number;
  is_active: boolean;
  created_at: string;
}

export interface OrderForm {
  id: string;
  product_id: string;
  created_by?: string;
  form_name: string;
  public_slug: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  products?: { name: string } | null;
  order_form_packages?: { package_id: string }[];
}

/** Shape returned by the get_public_form() database function. */
export interface PublicForm {
  slug: string;
  form_name: string;
  description: string | null;
  product: { name: string; description: string | null; image_url: string | null };
  packages: { id: string; package_name: string; price: number }[];
}

export interface OrderRow {
  id: string;
  order_number: string;
  created_at: string;
  updated_at: string;
  customer_name: string;
  phone: string;
  alternative_phone: string | null;
  whatsapp_phone: string | null;
  email: string | null;
  delivery_note: string | null;
  delivery_option: string | null;
  delivery_date: string | null;
  staff_id: string | null;
  form_id: string | null;
  staff_name: string | null;
  form_name: string | null;
  state: string;
  city: string;
  delivery_address: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: OrderStatus;
  notes: string | null;
  package_name: string | null;
  product_id: string;
  last_updated_by: string | null;
  products: { name: string } | null;
  updater: { full_name: string } | null;
}

export interface OrderStats {
  total: number;
  today: number;
  unconfirmed: number;
  confirmed: number;
  in_process: number;
  delivered: number;
  cancelled: number;
  delivered_revenue: number;
}

export interface CustomerSummary {
  id: string;
  full_name: string;
  phone: string;
  alternative_phone: string | null;
  created_at: string;
  total_orders: number;
  total_amount: number;
  delivered_amount: number;
  last_order_at: string | null;
}

export interface ReportData {
  summary: { total: number; unconfirmed: number; confirmed: number; in_process: number; delivered: number; cancelled: number; delivered_revenue: number; pending_value: number };
  series: { period: string; orders: number; delivered: number; revenue: number }[];
  best_sellers: { name: string; orders: number; units: number; delivered: number; revenue: number }[];
  staff: { id: string; full_name: string; role: string; is_active: boolean; status_changes: number; edits: number; last_active: string | null }[];
}
