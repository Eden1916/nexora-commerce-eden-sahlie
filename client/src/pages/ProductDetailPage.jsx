import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'

export default function ProductDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { refreshCart } = useNotifications()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/products/${id}`)
      .then(r => setProduct(r.data.product))
      .finally(() => setLoading(false))
  }, [id])

  async function addToCart() {
    if (!user) return navigate('/login')
    try {
      await api.post('/cart/items', { productId: id, quantity })
      refreshCart()
      setIsError(false)
      setMessage('Added to cart!')
      setTimeout(() => setMessage(''), 2500)
    } catch (err) {
      setIsError(true)
      setMessage(err.response?.data?.message || 'Failed to add to cart')
    }
  }

  if (loading) return <p className="text-slate-400 py-16 text-center">Loading...</p>
  if (!product) return <p className="text-red-500 py-16 text-center">Product not found.</p>

  return (
    <div className="max-w-2xl mx-auto">
      <Link to="/products" className="text-sm text-slate-500 hover:text-emerald-600 mb-4 inline-block">
        ← Back to catalog
      </Link>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} className="w-full h-72 object-cover" />
        ) : (
          <div className="w-full h-72 bg-slate-50 flex items-center justify-center text-slate-200 text-7xl">📦</div>
        )}
        <div className="p-6">
          <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
            {product.category?.name}
          </span>
          <h1 className="text-2xl font-bold text-slate-800 mt-3 mb-1">{product.name}</h1>
          <p className="text-sm text-slate-400 mb-4">Sold by <span className="font-medium text-slate-600">{product.sellerProfile?.storeName}</span></p>

          {product.description && (
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">{product.description}</p>
          )}

          <div className="flex items-center justify-between mb-6 p-4 bg-slate-50 rounded-xl">
            <div>
              <p className="text-xs text-slate-400">Price</p>
              <span className="text-3xl font-bold text-emerald-600">${Number(product.price).toFixed(2)}</span>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">In stock</p>
              {product.stock === 0 ? (
                <span className="inline-block mt-1 text-[11px] font-semibold bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded-full">Out of stock</span>
              ) : (
                <p className="text-lg font-semibold text-slate-700">{product.stock} units</p>
              )}
            </div>
          </div>

          {user?.role === 'CUSTOMER' && (
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Qty</label>
                <input
                  type="number"
                  min={1}
                  max={product.stock}
                  value={quantity}
                  onChange={e => setQuantity(Math.max(1, Math.min(product.stock, Number(e.target.value) || 1)))}
                  disabled={product.stock === 0}
                  className="w-20 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 disabled:opacity-50"
                />
              </div>
              <button
                onClick={addToCart}
                disabled={product.stock === 0}
                className="flex-1 bg-emerald-600 text-white py-2.5 rounded-lg font-medium hover:bg-emerald-700 transition mt-4 disabled:opacity-50 disabled:cursor-not-allowed">
                {product.stock === 0 ? 'Out of stock' : 'Add to Cart'}
              </button>
            </div>
          )}

          {!user && (
            <Link to="/login" className="block text-center w-full bg-emerald-600 text-white py-2.5 rounded-lg font-medium hover:bg-emerald-700 transition">
              Login to purchase
            </Link>
          )}

          {message && (
            <p className={`text-sm mt-3 ${isError ? 'text-red-500' : 'text-emerald-600'}`}>{message}</p>
          )}
        </div>
      </div>
    </div>
  )
}
