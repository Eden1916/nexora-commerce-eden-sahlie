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
      <div className="max-w-lg mx-auto mt-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-10 text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">✅</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Order Placed!</h1>
          <p className="text-slate-500 text-sm mb-1">Transaction reference</p>
          <p className="font-mono text-xs bg-slate-50 px-3 py-2 rounded-lg inline-block mb-4">{result.payment.transactionRef}</p>
          <div className="bg-emerald-50 rounded-xl p-4 mb-6">
            <p className="text-sm text-slate-600">Total charged</p>
            <p className="text-3xl font-bold text-emerald-600">${Number(result.payment.amount).toFixed(2)}</p>
          </div>
          <button
            onClick={() => navigate('/orders')}
            className="w-full bg-emerald-600 text-white py-3 rounded-xl font-medium hover:bg-emerald-700 transition"
          >
            View My Orders
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto mt-8">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8">
        <h1 className="text-2xl font-bold text-slate-800 mb-1">Checkout</h1>
        <p className="text-slate-500 text-sm mb-6">Enter your shipping details to place your order</p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleCheckout} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Shipping Address</label>
            <textarea
              rows={3}
              value={shippingAddress}
              onChange={e => setShippingAddress(e.target.value)}
              placeholder="Enter your full shipping address"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 resize-none"
              required
            />
          </div>
          <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-sm text-amber-700 flex gap-2">
            <span>💳</span>
            <span>Payment is simulated — no real charges will be made.</span>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 text-white py-3 rounded-xl font-medium hover:bg-emerald-700 transition disabled:opacity-50"
          >
            {loading ? 'Placing order...' : 'Place Order'}
          </button>
        </form>
      </div>
    </div>
  )
}
