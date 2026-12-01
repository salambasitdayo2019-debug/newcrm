import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Spinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-navy-500">
      <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" />
    </div>
  );
}

/** Only signed-in, active users get through. */
export function RequireAuth() {
  const { session, profile, loading, recovering } = useAuth();
  if (loading) return <Spinner />;
  if (recovering) return <Navigate to="/reset-password" replace />;
  if (!session || !profile) return <Navigate to="/login" replace />;
  return <Outlet />;
}

/** Admin-only routes. */
export function RequireAdmin() {
  const { isAdmin } = useAuth();
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
