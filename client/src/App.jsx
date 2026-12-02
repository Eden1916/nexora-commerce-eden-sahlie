import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'

import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ProductCatalogPage from './pages/ProductCatalogPage'
import ProductDetailPage from './pages/ProductDetailPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import SellerProductsPage from './pages/seller/SellerProductsPage'
import SellerOrdersPage from './pages/seller/SellerOrdersPage'
import SellerProfilePage from './pages/seller/SellerProfilePage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="">
        <Routes>
          {/* Public */}
          <Route path="/" element={<ProductCatalogPage />} />
          <Route path="/products" element={<ProductCatalogPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Customer */}
          <Route path="/cart" element={
            <ProtectedRoute roles={['CUSTOMER']}>
              <CartPage />
            </ProtectedRoute>
          } />
          <Route path="/checkout" element={
            <ProtectedRoute roles={['CUSTOMER']}>
              <CheckoutPage />
            </ProtectedRoute>
          } />
          <Route path="/orders" element={
            <ProtectedRoute roles={['CUSTOMER']}>
              <OrdersPage />
            </ProtectedRoute>
          } />

          {/* Seller */}
          <Route path="/seller/products" element={
            <ProtectedRoute roles={['SELLER']}>
              <SellerProductsPage />
            </ProtectedRoute>
          } />
          <Route path="/seller/orders" element={
            <ProtectedRoute roles={['SELLER']}>
              <SellerOrdersPage />
            </ProtectedRoute>
          } />
          <Route path="/seller/profile" element={
            <ProtectedRoute roles={['SELLER']}>
              <SellerProfilePage />
            </ProtectedRoute>
          } />

          {/* Admin */}
          <Route path="/admin" element={
            <ProtectedRoute roles={['ADMIN']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          } />
        </Routes>
      </main>
    </div>
  )
}
