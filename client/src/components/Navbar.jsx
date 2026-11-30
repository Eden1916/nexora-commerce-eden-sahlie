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
    <nav className="bg-indigo-700 text-white px-6 py-3 flex items-center justify-between shadow">
      <Link to="/" className="text-xl font-bold tracking-tight">
        Nexora
      </Link>

      <div className="flex items-center gap-5 text-sm">
        <Link to="/products" className="hover:underline">Catalog</Link>

        {!user && (
          <>
            <Link to="/login" className="hover:underline">Login</Link>
            <Link to="/register" className="bg-white text-indigo-700 px-3 py-1 rounded font-medium hover:bg-indigo-50">
              Register
            </Link>
          </>
        )}

        {user?.role === 'CUSTOMER' && (
          <>
            <Link to="/cart" className="hover:underline">Cart</Link>
            <Link to="/orders" className="hover:underline">My Orders</Link>
          </>
        )}

        {user?.role === 'SELLER' && (
          <>
            <Link to="/seller/products" className="hover:underline">My Products</Link>
            <Link to="/seller/orders" className="hover:underline">Orders</Link>
          </>
        )}

        {user?.role === 'ADMIN' && (
          <Link to="/admin" className="hover:underline">Dashboard</Link>
        )}

        {user && (
          <button
            onClick={handleLogout}
            className="bg-white text-indigo-700 px-3 py-1 rounded font-medium hover:bg-indigo-50"
          >
            Logout
          </button>
        )}
      </div>
    </nav>
  )
}
