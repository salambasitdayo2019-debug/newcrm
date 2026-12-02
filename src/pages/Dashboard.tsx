import { Link } from 'react-router-dom';
import { Archive } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import StatsCards from '../components/StatsCards';
import OrdersTable from '../components/OrdersTable';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { isAdmin } = useAuth();
  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={isAdmin ? 'Live view of incoming orders. Changes appear for everyone instantly.' : 'Live orders submitted through your forms.'}
        action={isAdmin && <Link to="/deleted-orders" className="btn-secondary"><Archive className="h-4 w-4" />Deleted orders</Link>}
      />
      <StatsCards />
      <OrdersTable />
    </>
  );
}
