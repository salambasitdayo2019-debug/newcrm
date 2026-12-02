import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Archive, BarChart3, LayoutDashboard, ListOrdered, LogOut, Menu, Package, RotateCcw, Settings, Users, UserCog, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOrdersRealtime } from '../hooks/useOrdersRealtime';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'All Orders', icon: ListOrdered },
  { to: '/products', label: 'Products & Order Forms', icon: Package },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/recovery', label: 'Cart Recovery', icon: RotateCcw },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3, admin: true },
  { to: '/deleted-orders', label: 'Deleted Orders', icon: Archive, admin: true },
  { to: '/users', label: 'User Management', icon: UserCog, admin: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const items = links.filter((l) => !l.admin || isAdmin);
  const [fresh, setFresh] = useState<{ id: string; number: string } | null>(null);

  useOrdersRealtime((c) => {
    if (c.type !== 'INSERT') return;
    setFresh({ id: c.id, number: c.orderNumber ?? 'New order' });
    window.setTimeout(() => setFresh(null), 8000);
  });

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 px-3">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive ? 'bg-brand-50 text-brand-700' : 'text-navy-500 hover:bg-gray-50 hover:text-navy-900'
            }`
          }
        >
          <Icon className="h-[18px] w-[18px] shrink-0" />
          {!isAdmin && to === '/products' ? 'Order Forms' : label}
        </NavLink>
      ))}
      <button
        onClick={() => void signOut()}
        className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-500 transition-colors hover:bg-gray-50 hover:text-navy-900"
      >
        <LogOut className="h-[18px] w-[18px]" />
        Logout
      </button>
    </nav>
  );

  const brand = (
    <div className="px-6 py-6">
      <p className="text-lg font-bold tracking-tight text-navy-950">Orders CRM</p>
      <p className="mt-0.5 truncate text-xs text-navy-500">{profile?.full_name}</p>
      <p className="text-xs capitalize text-navy-400">{profile?.role}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-gray-100 bg-white pb-4 lg:flex">
        {brand}
        {nav}
      </aside>

      {/* Mobile top bar + drawer */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3 lg:hidden">
        <p className="font-bold text-navy-950">Orders CRM</p>
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 text-navy-700 hover:bg-gray-50" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white pb-4 shadow-xl">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-3 rounded-lg p-2 text-navy-500 hover:bg-gray-50" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {brand}
            {nav}
          </aside>
        </div>
      )}

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>

      {fresh && (
        <Link
          to={`/orders/${fresh.id}`}
          onClick={() => setFresh(null)}
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-xl bg-navy-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          New order received: {fresh.number}
        </Link>
      )}
    </div>
  );
}
