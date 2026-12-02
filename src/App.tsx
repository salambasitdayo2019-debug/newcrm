import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { RequireAdmin, RequireAuth } from './components/Guards';
import Layout from './components/Layout';
import Login from './pages/Login';
import ResetPassword from './pages/ResetPassword';
import Settings from './pages/Settings';
import UserManagement from './pages/UserManagement';
import Products from './pages/Products';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Customers from './pages/Customers';
import Reports from './pages/Reports';
import PublicOrder from './pages/PublicOrder';
import CartRecovery from './pages/CartRecovery';
import DeletedOrders from './pages/DeletedOrders';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/order/:slug" element={<PublicOrder />} />

          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="customers" element={<Customers />} />
              <Route path="recovery" element={<CartRecovery />} />
              <Route path="settings" element={<Settings />} />
              <Route path="products" element={<Products />} />
              <Route element={<RequireAdmin />}>
                <Route path="reports" element={<Reports />} />
                <Route path="users" element={<UserManagement />} />
                <Route path="deleted-orders" element={<DeletedOrders />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
