import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { useNotifications } from '../context/NotificationContext'

export default function CartPage() {
  const [cart, setCart] = useState(null)
  const [loading, setLoading] = useState(true)
  const [shippingAddress, setShippingAddress] = useState({ fullName: '', street: '', city: '', postalCode: '' })
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const { refreshCart } = useNotifications()
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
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
    refreshCart()
  }

  async function removeItem(itemId) {
    await api.delete(`/cart/items/${itemId}`)
    fetchCart()
    refreshCart()
  }

  async function handleCheckout(e) {
    e.preventDefault()
    setError('')

    const normalizedPhone = phone.trim()
    if (!/^\+?[0-9][0-9 -]{7,10}[0-9]$/.test(normalizedPhone)) {
      setPhoneError('A valid phone number is required (9-12 digits, optional leading +)')
      return
    }
    setPhoneError('')

    setCheckoutLoading(true)
    const fullAddress = `${shippingAddress.fullName}, ${shippingAddress.street}, ${shippingAddress.city} ${shippingAddress.postalCode} | Phone: ${normalizedPhone}`
    try {
      const { data } = await api.post('/checkout', { shippingAddress: fullAddress })
      setResult(data)
      refreshCart()
    } catch (err) {
      setError(err.response?.data?.message || 'Checkout failed')
    } finally {
      setCheckoutLoading(false)
    }
  }

  if (loading) return <p className="text-slate-400 py-16 text-center">Loading cart...</p>

  const items = cart?.items || []

  if (result) {
    return (
      <div className="max-w-lg mx-auto mt-8">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-10 text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">✅</div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Order Placed!</h1>
          <p className="font-mono text-xs bg-slate-50 px-3 py-2 rounded-lg inline-block mb-4">{result.payment.transactionRef}</p>
          <div className="bg-emerald-50 rounded-xl p-4 mb-6">
            <p className="text-sm text-slate-600">Total charged</p>
            <p className="text-3xl font-bold text-emerald-600">${Number(result.payment.amount).toFixed(2)}</p>
          </div>
          <button onClick={() => navigate('/orders')}
            className="w-full bg-slate-800 text-white py-3 rounded-xl font-medium hover:bg-slate-900 transition">
            View My Orders
          </button>
        </div>
      </div>
    )
  }

  // Group items by seller
  const sellerGroups = {}
  for (const item of items) {
    const storeName = item.product.sellerProfile?.storeName || 'Store'
    if (!sellerGroups[storeName]) sellerGroups[storeName] = []
    sellerGroups[storeName].push(item)
  }

  const sellerSubtotals = Object.entries(sellerGroups).map(([store, storeItems]) => ({
    store,
    subtotal: storeItems.reduce((s, i) => s + Number(i.product.price) * i.quantity, 0),
  }))
  const total = sellerSubtotals.reduce((s, g) => s + g.subtotal, 0)

  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <h1 className="text-2xl font-bold text-slate-800">Cart and checkout</h1>
        <button onClick={() => navigate('/products')} className="text-sm text-slate-500 hover:underline">
          Continue shopping →
        </button>
      </div>
      <p className="text-sm text-slate-400 mb-6">{items.length} item{items.length !== 1 ? 's' : ''} from {Object.keys(sellerGroups).length} independent seller{Object.keys(sellerGroups).length !== 1 ? 's' : ''}</p>

      {items.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-100">
          <p className="text-slate-400">Your cart is empty.</p>
        </div>
      ) : (
        <div className="flex gap-6 items-start">
          {/* Left — Cart items grouped by seller */}
          <div className="flex-1 space-y-4">
            {Object.entries(sellerGroups).map(([store, storeItems]) => (
              <div key={store} className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                  <span className="text-slate-400">🏪</span>
                  <span className="font-semibold text-slate-700 text-sm">{store}</span>
                  <span className="text-xs text-slate-400 ml-1">{storeItems.length} product{storeItems.length !== 1 ? 's' : ''}</span>
                </div>
                {storeItems.map(item => (
                  <div key={item.id} className="flex items-center gap-4 px-4 py-3 border-b border-slate-50 last:border-0">
                    {item.product.imageUrl ? (
                      <img src={item.product.imageUrl} alt={item.product.name} className="w-14 h-14 object-cover rounded-lg" />
                    ) : (
                      <div className="w-14 h-14 bg-slate-100 rounded-lg flex items-center justify-center text-slate-300">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="font-medium text-slate-800 text-sm">{item.product.name}</p>
                      <p className="text-xs text-slate-400">${Number(item.product.price).toFixed(2)} each</p>
                      <button onClick={() => removeItem(item.id)} className="text-xs text-slate-400 hover:text-red-500 mt-0.5">Remove</button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="w-7 h-7 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm">−</button>
                      <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="w-7 h-7 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm">+</button>
                    </div>
                    <span className="font-semibold text-slate-800 text-sm w-16 text-right">
                      ${(Number(item.product.price) * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
                <div className="px-4 py-2 bg-slate-50 text-right text-sm font-medium text-slate-600">
                  Seller subtotal: ${sellerSubtotals.find(g => g.store === store)?.subtotal.toFixed(2)}
                </div>
              </div>
            ))}

            <p className="text-xs text-slate-400 flex items-center gap-1">
              <span>ⓘ</span> Items from different sellers are fulfilled and shipped separately.
            </p>
          </div>

          {/* Right — Checkout form */}
          <div className="w-80 shrink-0">
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <h2 className="font-semibold text-slate-800 mb-4">Checkout</h2>
              <p className="text-xs text-slate-500 uppercase tracking-wide mb-3">Shipping address</p>

              {error && <p className="text-red-500 text-sm mb-3">{error}</p>}

              <form onSubmit={handleCheckout} className="space-y-3">
                <input type="text" placeholder="Full name" value={shippingAddress.fullName}
                  onChange={e => setShippingAddress({ ...shippingAddress, fullName: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" required />
                <input type="text" placeholder="Street address" value={shippingAddress.street}
                  onChange={e => setShippingAddress({ ...shippingAddress, street: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" required />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="City" value={shippingAddress.city}
                    onChange={e => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" required />
                  <input type="text" placeholder="Postal code" value={shippingAddress.postalCode}
                    onChange={e => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
                </div>
                <input type="tel" placeholder="Phone number (e.g. +251 911 234 567)" value={phone}
                  onChange={e => { setPhone(e.target.value); if (phoneError) setPhoneError('') }}
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 ${phoneError ? 'border-red-300 focus:ring-red-200' : 'border-slate-200 focus:ring-slate-300'}`}
                  required />
                {phoneError && <p className="text-red-500 text-xs -mt-1">{phoneError}</p>}

                {/* Order summary */}
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Order summary</p>
                  <div className="space-y-1 text-sm">
                    {sellerSubtotals.map(g => (
                      <div key={g.store} className="flex justify-between text-slate-600">
                        <span>{g.store} subtotal</span>
                        <span>${g.subtotal.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-slate-500">
                      <span>Shipping</span>
                      <span>Free</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-800 pt-1 border-t border-slate-100">
                      <span>Total</span>
                      <span>${total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-400 flex items-center gap-1 bg-slate-50 p-2 rounded-lg">
                  <span>ⓘ</span> Simulated payment; funds are held until you confirm delivery.
                </p>

                <button type="submit" disabled={checkoutLoading}
                  className="w-full bg-slate-800 text-white py-2.5 rounded-lg font-medium hover:bg-slate-900 transition disabled:opacity-50 flex items-center justify-between px-4">
                  <span>{checkoutLoading ? 'Placing order...' : 'Place Order'}</span>
                  <span>›</span>
                </button>
                <p className="text-xs text-slate-400 text-center">No real payment will be processed.</p>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
