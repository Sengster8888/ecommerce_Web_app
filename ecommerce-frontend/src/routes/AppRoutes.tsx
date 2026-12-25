import React from 'react';
import { Routes, Route } from 'react-router-dom';

import LoginPage from '../pages/LoginPage';
import HomePage from '../pages/HomePage';
import ProductsPage from '../pages/ProductsPage';
import ShopPage from '../pages/ShopPage';
import ProductDetailPage from '../pages/ProductDetailPage';
import CartPage from '../pages/CartPage';
import CheckoutPage from '../pages/CheckoutPage';
import MobileCheckoutPage from '../pages/mobile/MobileCheckoutPage';
import { useIsMobile } from '../hooks/useIsMobile';

const CheckoutRouteWrapper = () => {
  const isMobile = useIsMobile();
  return isMobile ? <MobileCheckoutPage /> : <CheckoutPage />;
};
import OrdersPage from '../pages/OrdersPage';
import MobileOrdersPage from '../pages/mobile/MobileOrdersPage';

const OrdersRouteWrapper = () => {
  const isMobile = useIsMobile();
  return isMobile ? <MobileOrdersPage /> : <OrdersPage />;
};
import OrderDetailPage from '../pages/OrderDetailPage';
import MobileOrderDetailPage from '../pages/mobile/MobileOrderDetailPage';

const OrderDetailRouteWrapper = () => {
  const isMobile = useIsMobile();
  return isMobile ? <MobileOrderDetailPage /> : <OrderDetailPage />;
};


import MobileCatalogPage from '../pages/mobile/MobileCatalogPage';

const ProductsRouteWrapper = () => {
  const isMobile = useIsMobile();
  return isMobile ? <MobileCatalogPage /> : <ProductsPage />;
};
import ProfilePage from '../pages/ProfilePage';
import MobileProfilePage from '../pages/mobile/MobileProfilePage';

const ProfileRouteWrapper = () => {
  const isMobile = useIsMobile();
  return isMobile ? <MobileProfilePage /> : <ProfilePage />;
};

import CollectionPage from '../pages/CollectionPage';
import MobileCollectionPage from '../pages/mobile/MobileCollectionPage';

const CollectionsRouteWrapper = () => {
  const isMobile = useIsMobile();
  return isMobile ? <MobileCollectionPage /> : <CollectionPage />;
};

import RegisterPage from '../pages/RegisterPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import NotFoundPage from '../pages/NotFoundPage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminProductsPage from '../pages/admin/AdminProductsPage';
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage';
import AdminOrdersPage from '../pages/admin/AdminOrdersPage';
import AdminCustomersPage from '../pages/admin/AdminCustomersPage';
import AdminDiscountsPage from '../pages/admin/AdminDiscountsPage';
import AdminPaymentsPage from '../pages/admin/AdminPaymentsPage';
import AdminInventoryPage from '../pages/admin/AdminInventoryPage';
import { AdminLayout } from '../components/admin/AdminLayout';
import WishlistPage from '../pages/WishlistPage';
import { ProtectedRoute } from './ProtectedRoute';
import { StorefrontRoute } from './StorefrontRoute';
import { Outlet } from 'react-router-dom';

const StorefrontLayout = () => {
  return (
    <StorefrontRoute>
      <Outlet />
    </StorefrontRoute>
  );
};

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* All Public and Customer Routes wrapped to redirect Admins */}
      <Route element={<StorefrontLayout />}>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/collections" element={<CollectionsRouteWrapper />} />
        <Route path="/products" element={<ProductsRouteWrapper />} />
        <Route path="/wishlist" element={
          <ProtectedRoute>
            <WishlistPage />
          </ProtectedRoute>
        } />
        <Route path="/shop" element={<ShopPage />} />

        <Route path="/products/:id" element={<ProductDetailPage />} />

        {/* Home Page */}
        <Route path="/" element={<HomePage />} />

        {/* Customer Protected Routes */}
        <Route
          path="/cart"
          element={
            <ProtectedRoute>
              <CartPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute>
              <CheckoutRouteWrapper />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <OrdersRouteWrapper />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute>
              <OrderDetailRouteWrapper />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfileRouteWrapper />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdmin>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="discounts" element={<AdminDiscountsPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
      </Route>

      {/* Catch-all 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
