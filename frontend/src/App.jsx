import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import api from './utils/api';

// Layouts
import PublicLayout from './components/shared/PublicLayout';
import VendorLayout from './components/vendor/VendorLayout';
import AdminLayout from './components/admin/AdminLayout';

// Public pages
import HomePage from './pages/HomePage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import VendorStorePage from './pages/VendorStorePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderTrackingPage from './pages/OrderTrackingPage';

// Customer pages
import CustomerOrdersPage from './pages/customer/OrdersPage';
import CustomerProfilePage from './pages/customer/ProfilePage';

// Vendor pages
import VendorDashboard from './pages/vendor/Dashboard';
import VendorProducts from './pages/vendor/Products';
import VendorOrders from './pages/vendor/Orders';
import VendorCommissions from './pages/vendor/Commissions';
import VendorOnboarding from './pages/vendor/Onboarding';

// Admin pages
import AdminDashboard from './pages/admin/Dashboard';
import AdminVendors from './pages/admin/Vendors';
import AdminProducts from './pages/admin/Products';
import AdminOrders from './pages/admin/Orders';

// Guards
const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) return <Navigate to="/" replace />;
  return children;
};

export default function App() {
  const { accessToken, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (accessToken) {
      api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
    }
  }, [accessToken]);

  return (
    <Routes>
      {/* Public */}
      <Route element={<PublicLayout />}>
        <Route path="/"                    element={<HomePage />} />
        <Route path="/products"            element={<ProductsPage />} />
        <Route path="/products/:slug"      element={<ProductDetailPage />} />
        <Route path="/vendors/:slug"       element={<VendorStorePage />} />
        <Route path="/cart"                element={<CartPage />} />
        <Route path="/track/:orderNumber"  element={<OrderTrackingPage />} />
        <Route path="/login"               element={isAuthenticated ? <Navigate to="/" /> : <LoginPage />} />
        <Route path="/register"            element={isAuthenticated ? <Navigate to="/" /> : <RegisterPage />} />
      </Route>

      {/* Checkout */}
      <Route path="/checkout" element={
        <ProtectedRoute><CheckoutPage /></ProtectedRoute>
      } />

      {/* Customer */}
      <Route path="/account" element={<ProtectedRoute><PublicLayout /></ProtectedRoute>}>
        <Route path="orders"  element={<CustomerOrdersPage />} />
        <Route path="profile" element={<CustomerProfilePage />} />
      </Route>

      {/* Vendor */}
      <Route path="/vendor" element={
        <ProtectedRoute roles={['vendor', 'admin']}>
          <VendorLayout />
        </ProtectedRoute>
      }>
        <Route index            element={<VendorDashboard />} />
        <Route path="products"  element={<VendorProducts />} />
        <Route path="orders"    element={<VendorOrders />} />
        <Route path="commissions" element={<VendorCommissions />} />
        <Route path="onboarding" element={<VendorOnboarding />} />
      </Route>

      {/* Admin */}
      <Route path="/admin" element={
        <ProtectedRoute roles={['admin']}>
          <AdminLayout />
        </ProtectedRoute>
      }>
        <Route index             element={<AdminDashboard />} />
        <Route path="vendors"    element={<AdminVendors />} />
        <Route path="products"   element={<AdminProducts />} />
        <Route path="orders"     element={<AdminOrders />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
