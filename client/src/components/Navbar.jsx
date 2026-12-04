import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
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
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
          <input type="text" placeholder="Search products..."
            className="w-full border border-slate-200 rounded-lg pl-9 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-slate-50" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 text-xs">⌘/</span>
        </div>
      </div>

      {/* Right nav */}
      <div className="flex items-center gap-4 text-sm shrink-0">
        <Link to="/products" className="text-slate-600 hover:text-slate-800 font-medium">Browse</Link>

        {user?.role === 'CUSTOMER' && (
          <>
            <Link to="/orders" className="text-slate-600 hover:text-slate-800">My Orders</Link>
            <Link to="/cart" className="flex items-center gap-1 text-slate-600 hover:text-slate-800">
              <span>🛒</span> Cart
            </Link>
          </>
        )}

        {user?.role === 'SELLER' && (
          <>
            <Link to="/seller/products" className="text-slate-600 hover:text-slate-800">My Products</Link>
            <Link to="/seller/orders" className="text-slate-600 hover:text-slate-800">Orders</Link>
            <Link to="/seller/profile" className="text-slate-600 hover:text-slate-800">Store Profile</Link>
          </>
        )}

        {user?.role === 'ADMIN' && (
          <Link to="/admin" className="text-slate-600 hover:text-slate-800">Dashboard</Link>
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
