import { Routes, Route, Navigate } from 'react-router-dom';

import AdminDashboard from '../pages/admin/AdminDashboard';
import ManageProducts from '../pages/admin/ManageProducts';
import AdminSales from '../pages/admin/AdminSales';
import SellerManagement from '../pages/admin/SellerManagement';
import AdminReports from '../pages/admin/AdminReports';
import SellerDashboard from '../pages/seller/SellerDashboard';
import SellerManageProducts from '../pages/seller/ManageProducts';
import SellerPaymentMode from '../pages/seller/PaymentMode';
import SellerReturns from '../pages/seller/Returns';
import ManageCoupons from '../pages/admin/ManageCoupons';

import Login from '../pages/client/ClientLogin';
import ClientRegister from '../pages/client/ClientRegister';
import SellerRegister from '../pages/client/SellerRegister';
import Home from '../pages/client/Home';
import ProductDetails from '../pages/client/ProductDetails';
import Cart from '../pages/client/Cart';
import SavedItems from '../pages/client/SavedItems';
import Checkout from '../pages/client/Checkout';
import MyOrders from '../pages/client/MyOrders';
import OrderTracking from '../pages/client/OrderTracking';

import AdminProtectedRoute from './AdminProtectedRoute';
import ClientProtectedRoute from './ClientProtectedRoute';
import SellerProtectedRoute from './SellerProtectedRoute';

import AdminLayout from '../components/admin/AdminLayout';
import ClientLayout from '../components/client/ClientLayout';
import SellerLayout from '../components/seller/SellerLayout';
import SellerOrders from '../pages/seller/SellerOrders';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/login/client" element={<Navigate to="/login" replace />} />
      <Route path="/login/admin" element={<Navigate to="/login" replace />} />
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route path="/client/login" element={<Navigate to="/login" replace />} />
      <Route path="/register" element={<ClientRegister />} />
      <Route path="/seller/register" element={<SellerRegister/>}/>
      <Route path="/client/register" element={<Navigate to="/register" replace />} />

      <Route element={<AdminProtectedRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="products" element={<ManageProducts />} />
          <Route path="sales" element={<AdminSales />} />
          <Route path="sellers" element={<SellerManagement />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="coupons" element={<ManageCoupons />} />
        </Route>
      </Route>

      <Route element={<SellerProtectedRoute />}>
        <Route path="/seller" element={<SellerLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<SellerDashboard />} />
          <Route path="products" element={<SellerManageProducts />} />
          <Route path="orders" element={<SellerOrders />} />
          <Route path="payments" element={<SellerPaymentMode />} />
          <Route path="returns" element={<SellerReturns />} />
        </Route>
      </Route>

      <Route element={<ClientProtectedRoute />}>
        <Route path="/shop" element={<ClientLayout />}>
          <Route index element={<Home />} />
          <Route path="products/:id" element={<ProductDetails />} />
        </Route>
        <Route path="/client" element={<ClientLayout />}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<Home />} />
          <Route path="products/:id" element={<ProductDetails />} />
          <Route path="cart" element={<Cart />} />
          <Route path="saved-items" element={<SavedItems />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="orders" element={<MyOrders />} />
          <Route path="orders/:id/track" element={<OrderTracking />} />
        </Route>
      </Route>

      <Route path="*" element={<h1>404 - Page Not Found</h1>} />
    </Routes>
  );
}

export default AppRoutes;