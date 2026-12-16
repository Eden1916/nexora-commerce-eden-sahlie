import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useNotifications, badgeLabel } from '../context/NotificationContext'
import { useState } from 'react'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { cartCount, sellerProcessing, adminDisputes, ordersUnseen, clearAll } = useNotifications()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')

  function handleLogout() {
    clearAll()
    logout()
    navigate('/login')
  }

  function handleSearch(e) {
    e.preventDefault()
    const q = searchQuery.trim()
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products')
  }

  return (
    <nav className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-4 shadow-sm">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2 shrink-0">
        <div className="w-7 h-7 bg-slate-800 rounded-md flex items-center justify-center text-white text-xs font-bold">⊞</div>
        <span className="font-bold text-slate-800 tracking-tight">NEXORA<br /><span className="text-xs font-normal text-slate-400 tracking-widest">COMMERCE</span></span>
      </Link>

      {/* Search bar — center */}
      <div className="flex-1 max-w-xl">
        <form onSubmit={handleSearch}>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full border border-slate-200 rounded-lg pl-9 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-slate-50" />
            <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 text-xs hover:text-slate-500">⌘/</button>
          </div>
        </form>
      </div>

      {/* Right nav */}
      <div className="flex items-center gap-4 text-sm shrink-0">
        <Link to="/products" className="text-slate-600 hover:text-slate-800 font-medium">Browse</Link>

        {user?.role === 'CUSTOMER' && (
          <>
            <Link to="/orders" className="flex items-center gap-1 text-slate-600 hover:text-slate-800">
              My Orders
              {ordersUnseen > 0 && (
                <span className="bg-blue-500 text-white text-[10px] font-semibold leading-none min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                  {badgeLabel(ordersUnseen)}
                </span>
              )}
            </Link>
            <Link to="/cart" className="flex items-center gap-1 text-slate-600 hover:text-slate-800">
              <span>🛒</span> Cart
              {cartCount > 0 && (
                <span className="bg-emerald-600 text-white text-[10px] font-semibold leading-none min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                  {badgeLabel(cartCount)}
                </span>
              )}
            </Link>
          </>
        )}

        {user?.role === 'SELLER' && (
          <>
            <Link to="/seller/products" className="text-slate-600 hover:text-slate-800">My Products</Link>
            <Link to="/seller/orders" className="flex items-center gap-1 text-slate-600 hover:text-slate-800">
              Orders
              {sellerProcessing > 0 && (
                <span className="bg-amber-500 text-white text-[10px] font-semibold leading-none min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                  {badgeLabel(sellerProcessing)}
                </span>
              )}
            </Link>
            <Link to="/seller/profile" className="text-slate-600 hover:text-slate-800">Store Profile</Link>
          </>
        )}

        {user?.role === 'ADMIN' && (
          <>
            <Link to="/admin" className="text-slate-600 hover:text-slate-800">Dashboard</Link>
            <Link to="/admin#disputes" className="flex items-center gap-1 text-slate-600 hover:text-slate-800">
              Disputes
              {adminDisputes > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-semibold leading-none min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                  {badgeLabel(adminDisputes)}
                </span>
              )}
            </Link>
          </>
        )}

        {!user ? (
          <Link to="/login" className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg hover:bg-slate-50 text-sm">
            <span>👤</span> Account
          </Link>
        ) : (
          <button onClick={handleLogout}
            className="flex items-center gap-1.5 border border-slate-200 text-slate-600 px-3 py-1.5 rounded-lg hover:bg-slate-50 text-sm">
            <span>👤</span> {user.name?.split(' ')[0] || 'Account'}
          </button>
        )}
      </div>
    </nav>
  )
}
