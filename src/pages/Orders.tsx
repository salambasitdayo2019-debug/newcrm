import { PageHeader } from '../components/PageHeader';
import OrdersTable from '../components/OrdersTable';
import { useAuth } from '../context/AuthContext';

export default function Orders() {
  const { isAdmin } = useAuth();
  return (
    <>
      <PageHeader title={isAdmin ? 'All Orders' : 'Your Orders'} subtitle={isAdmin ? 'Search, filter and update orders across the platform.' : 'Search, filter and update orders submitted through your forms.'} />
      <OrdersTable />
    </>
  );
}
