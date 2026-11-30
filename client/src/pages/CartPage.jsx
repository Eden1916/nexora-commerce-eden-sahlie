import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'

export default function CartPage() {
  const [cart, setCart] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  async function fetchCart() {
    const r = await api.get('/cart')
    setCart(r.data.cart)
    setLoading(false)
  }

  useEffect(() => { fetchCart() }, [])

  async function updateQuantity(itemId, quantity) {
    await api.patch(`/cart/items/${itemId}`, { quantity })
    fetchCart()
  }

  async function removeItem(itemId) {
    await api.delete(`/cart/items/${itemId}`)
    fetchCart()
  }

  if (loading) return <p className="text-gray-400">Loading cart...</p>

  const items = cart?.items || []
  const total = items.reduce((sum, i) => sum + Number(i.product.price) * i.quantity, 0)

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Your Cart</h1>

      {items.length === 0 ? (
        <p className="text-gray-400">Your cart is empty.</p>
      ) : (
        <>
          <div className="space-y-4 mb-6">
            {items.map(item => (
              <div key={item.id} className="bg-white rounded-xl shadow p-4 flex items-center gap-4">
                {item.product.imageUrl ? (
                  <img src={item.product.imageUrl} alt={item.product.name} className="w-16 h-16 object-cover rounded-lg" />
                ) : (
                  <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300 text-2xl">📦</div>
                )}
                <div className="flex-1">
                  <p className="font-medium text-gray-800 text-sm">{item.product.name}</p>
                  <p className="text-xs text-gray-400">{item.product.sellerProfile?.storeName}</p>
                  <p className="text-indigo-700 font-semibold text-sm mt-1">
                    ${Number(item.product.price).toFixed(2)} × {item.quantity} = ${(Number(item.product.price) * item.quantity).toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={item.product.stock}
                    value={item.quantity}
                    onChange={e => updateQuantity(item.id, Number(e.target.value))}
                    className="w-16 border rounded px-2 py-1 text-sm"
                  />
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-red-400 hover:text-red-600 text-xs"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl shadow p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total</p>
              <p className="text-2xl font-bold text-indigo-700">${total.toFixed(2)}</p>
            </div>
            <button
              onClick={() => navigate('/checkout')}
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700"
            >
              Proceed to Checkout
            </button>
          </div>
        </>
      )}
    </div>
  )
}
