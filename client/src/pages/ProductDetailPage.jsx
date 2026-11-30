import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'

export default function ProductDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [message, setMessage] = useState('')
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
      setMessage('Added to cart!')
      setTimeout(() => setMessage(''), 2500)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to add to cart')
    }
  }

  if (loading) return <p className="text-gray-400">Loading...</p>
  if (!product) return <p className="text-red-500">Product not found.</p>

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-xl shadow p-6">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} className="w-full h-64 object-cover rounded-lg mb-6" />
      ) : (
        <div className="w-full h-64 bg-gray-100 rounded-lg mb-6 flex items-center justify-center text-gray-300 text-6xl">📦</div>
      )}

      <p className="text-xs text-indigo-500 font-medium mb-1">{product.category?.name}</p>
      <h1 className="text-2xl font-bold text-gray-800 mb-1">{product.name}</h1>
      <p className="text-sm text-gray-400 mb-4">by {product.sellerProfile?.storeName}</p>

      {product.description && (
        <p className="text-sm text-gray-600 mb-4">{product.description}</p>
      )}

      <div className="flex items-center justify-between mb-6">
        <span className="text-2xl font-bold text-indigo-700">${Number(product.price).toFixed(2)}</span>
        <span className="text-sm text-gray-400">{product.stock} in stock</span>
      </div>

      {user?.role === 'CUSTOMER' && product.stock > 0 && (
        <div className="flex items-center gap-3">
          <input
            type="number"
            min={1}
            max={product.stock}
            value={quantity}
            onChange={e => setQuantity(Number(e.target.value))}
            className="w-20 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          <button
            onClick={addToCart}
            className="flex-1 bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700"
          >
            Add to Cart
          </button>
        </div>
      )}

      {message && <p className="text-sm text-green-600 mt-3">{message}</p>}
    </div>
  )
}
