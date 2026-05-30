import { createBrowserRouter } from 'react-router-dom';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { AppLayout } from '@/app/layouts/AppLayout';
import { AdminLayout } from '@/app/layouts/AdminLayout';
import { AccountLayout } from '@/app/layouts/AccountLayout';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPage } from '@/pages/auth/ForgotPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { CatalogPage } from '@/pages/catalog/CatalogPage';
import { PartDetailPage } from '@/pages/catalog/PartDetailPage';
import { CartPage } from '@/pages/cart/CartPage';
import { CheckoutPage } from '@/pages/cart/CheckoutPage';
import { OrderConfirmedPage } from '@/pages/cart/OrderConfirmedPage';
import { OrderListPage } from '@/pages/orders/OrderListPage';
import { OrderDetailPage } from '@/pages/orders/OrderDetailPage';
import { BookAppointmentPage } from '@/pages/appointments/BookAppointmentPage';
import { MyAppointmentsPage } from '@/pages/appointments/MyAppointmentsPage';
import { ProfilePage } from '@/pages/account/ProfilePage';
import { AddressesPage } from '@/pages/account/AddressesPage';
import { VehiclesPage } from '@/pages/account/VehiclesPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminPartsPage } from '@/pages/admin/AdminPartsPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminAppointmentsPage } from '@/pages/admin/AdminAppointmentsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminApiKeysPage } from '@/pages/admin/AdminApiKeysPage';
import { AdminZonesPage } from '@/pages/admin/AdminZonesPage';
import { AdminInventoryPage } from '@/pages/admin/AdminInventoryPage';
import { AdminWarehousesPage } from '@/pages/admin/AdminWarehousesPage';
import { AdminDiscountTiersPage } from '@/pages/admin/AdminDiscountTiersPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ErrorPage } from '@/pages/ErrorPage';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'forgot', element: <ForgotPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'catalog/:id', element: <PartDetailPage /> },
    ],
  },
  {
    element: <AppLayout />,
    children: [
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'orders', element: <OrderListPage /> },
      { path: 'orders/confirmed', element: <OrderConfirmedPage /> },
      { path: 'orders/:id', element: <OrderDetailPage /> },
      { path: 'appointments', element: <MyAppointmentsPage /> },
      { path: 'appointments/book', element: <BookAppointmentPage /> },
      {
        element: <AccountLayout />,
        children: [
          { path: 'account/profile', element: <ProfilePage /> },
          { path: 'account/addresses', element: <AddressesPage /> },
          { path: 'account/vehicles', element: <VehiclesPage /> },
        ],
      },
    ],
  },
  {
    path: 'admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'orders', element: <AdminOrdersPage /> },
      { path: 'appointments', element: <AdminAppointmentsPage /> },
      { path: 'users', element: <AdminUsersPage /> },
      { path: 'parts', element: <AdminPartsPage /> },
      { path: 'zones', element: <AdminZonesPage /> },
      { path: 'warehouses', element: <AdminWarehousesPage /> },
      { path: 'inventory', element: <AdminInventoryPage /> },
      { path: 'discount-tiers', element: <AdminDiscountTiersPage /> },
      { path: 'api-keys', element: <AdminApiKeysPage /> },
    ],
  },
  { path: '/error', element: <ErrorPage /> },
  { path: '*', element: <NotFoundPage /> },
], {
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});
