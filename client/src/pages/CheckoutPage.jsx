import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'

export default function CheckoutPage() {
  const [shippingAddress, setShippingAddress] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleCheckout(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/checkout', { shippingAddress })
      setResult(data)
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed')
    } finally {
      setLoading(false)
    }
  }

  if (result) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-xl shadow p-8 text-center">
        <div className="text-5xl mb-4">✅</div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Order Placed!</h1>
        <p className="text-sm text-gray-500 mb-1">
          Transaction: <span className="font-mono text-xs">{result.payment.transactionRef}</span>
        </p>
        <p className="text-sm text-gray-500 mb-6">
          Total paid: <span className="font-bold text-indigo-700">${Number(result.payment.amount).toFixed(2)}</span>
        </p>
        <button
          onClick={() => navigate('/orders')}
          className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700"
        >
          View My Orders
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto bg-white rounded-xl shadow p-8">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Checkout</h1>
      {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
      <form onSubmit={handleCheckout} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Shipping Address</label>
          <textarea
            rows={3}
            value={shippingAddress}
            onChange={e => setShippingAddress(e.target.value)}
            placeholder="Enter your full shipping address"
            className="w-full border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            required
          />
        </div>
        <div className="bg-indigo-50 rounded-lg p-3 text-sm text-indigo-700">
          💳 Payment is simulated — no real charges will be made.
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? 'Processing...' : 'Place Order'}
        </button>
      </form>
    </div>
  )
}
