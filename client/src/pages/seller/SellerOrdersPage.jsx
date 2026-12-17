import { useEffect, useState } from 'react'
import api from '../../api/axios'
import { useNotifications } from '../../context/NotificationContext'
import { parseShippingAddress } from '../../utils/parseAddress'

const fundStyle = {
  HELD: 'bg-slate-100 text-slate-600',
  RELEASED: 'bg-emerald-100 text-emerald-700',
  REFUNDED: 'bg-purple-100 text-purple-700',
}

export default function SellerOrdersPage() {
  const [sellerOrders, setSellerOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ text: '', error: false })
  const [pendingStatus, setPendingStatus] = useState({})
  const { refreshSeller } = useNotifications()

  async function fetchOrders() {
    const r = await api.get('/orders/seller')
    setSellerOrders(r.data.sellerOrders)
    setLoading(false)
    refreshSeller()
  }

  useEffect(() => { fetchOrders() }, [])

  function notify(text, error = false) {
    setMessage({ text, error })
    setTimeout(() => setMessage({ text: '', error: false }), 2500)
  }

  async function updateStatus(id, deliveryStatus) {
    if (!deliveryStatus) return
    try {
      await api.patch(`/orders/seller-orders/${id}/status`, { deliveryStatus })
      notify(`Marked as ${deliveryStatus}`)
      setPendingStatus(prev => { const n = { ...prev }; delete n[id]; return n })
      fetchOrders()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
      // Reset dropdown to current value
      setPendingStatus(prev => { const n = { ...prev }; delete n[id]; return n })
    }
  }

  if (loading) return <p className="text-slate-400 py-16 text-center">Loading orders...</p>

  return (
    <div className="flex gap-5">
      {/* Left sidebar */}
      <aside className="w-44 shrink-0">
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-3">
          <div className="flex items-center gap-2 mb-4 p-2 bg-slate-50 rounded-lg">
            <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">SA</div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Seller workspace</p>
              <p className="text-xs text-slate-400">Your store</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 uppercase tracking-wide px-2 mb-2">Management</p>
          <nav className="space-y-1">
            <a href="/seller/products" className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-500 hover:bg-slate-50 text-sm">
              <span>⊞</span> Products
            </a>
            <div className="flex items-center gap-2 px-2 py-2 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium">
              <span>🏠</span> Orders
            </div>
            <div className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-500 hover:bg-slate-50 text-sm cursor-pointer"
              onClick={() => window.location.href='/seller/profile'}>
              <span>👤</span> Store Profile
            </div>
          </nav>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1">
        <div className="mb-5">
          <h1 className="text-xl font-bold text-slate-800">Orders containing my products</h1>
          <p className="text-sm text-slate-400">Update delivery progress and track your payouts.</p>
        </div>

        {message.text && (
          <div className={`text-sm px-4 py-3 rounded-lg mb-4 ${message.error ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
            {message.text}
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-5">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Order</th>
                <th className="px-4 py-3 text-left">Customer</th>
                <th className="px-4 py-3 text-left">Ship to</th>
                <th className="px-4 py-3 text-left">Items</th>
                <th className="px-4 py-3 text-left">Delivery status</th>
                <th className="px-4 py-3 text-left">Fund status</th>
                <th className="px-4 py-3 text-left">Subtotal</th>
                <th className="px-4 py-3 text-left"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sellerOrders.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No orders yet.</td></tr>
              )}
              {sellerOrders.map(so => {
                const allowedNext = so.deliveryStatus === 'PROCESSING' ? ['PROCESSING', 'SHIPPED']
                  : so.deliveryStatus === 'SHIPPED' ? ['SHIPPED', 'DELIVERED']
                  : [so.deliveryStatus]
                return (
                  <tr key={so.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">#{so.order.id.slice(-3)}</p>
                      <p className="text-xs text-slate-400">{new Date(so.order.createdAt).toLocaleDateString()}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{so.order.customer.name}
                      <p className="text-xs text-slate-400">{so.order.customer.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const { name, address, phone } = parseShippingAddress(so.order.shippingAddress)
                        return (
                          <div className="text-xs text-slate-600 space-y-0.5">
                            {name    && <p className="font-medium">{name}</p>}
                            {address && <p className="text-slate-400">{address}</p>}
                            {phone   && <p className="text-slate-400">📞 {phone}</p>}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {so.orderItems.reduce((sum, i) => sum + i.quantity, 0)} unit{so.orderItems.reduce((sum, i) => sum + i.quantity, 0) !== 1 ? 's' : ''}
                      <p className="text-xs text-slate-400">{so.orderItems.length} product{so.orderItems.length !== 1 ? 's' : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={pendingStatus[so.id] || so.deliveryStatus}
                        onChange={e => {
                          const val = e.target.value
                          setPendingStatus(prev => ({ ...prev, [so.id]: val }))
                          if (val !== so.deliveryStatus) updateStatus(so.id, val)
                        }}
                        disabled={so.deliveryStatus === 'DELIVERED' || so.deliveryStatus === 'CANCELLED'}
                        className="border border-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:opacity-50">
                        {allowedNext.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${fundStyle[so.fundStatus]}`}>
                        {so.fundStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">${Number(so.subtotal).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      {so.issueReportedAt ? (
                        so.fundStatus === 'HELD' ? (
                          <div className="text-xs">
                            <p className="text-amber-700 font-medium">⚠️ Issue reported — funds on hold</p>
                            {so.issueReason && <p className="text-slate-400 mt-0.5">"{so.issueReason}"</p>}
                          </div>
                        ) : so.fundStatus === 'RELEASED' ? (
                          <p className="text-xs text-emerald-700">✓ Issue resolved — funds released to you</p>
                        ) : so.fundStatus === 'REFUNDED' ? (
                          <p className="text-xs text-purple-700">✓ Issue resolved — the customer was refunded</p>
                        ) : null
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* How fund release works */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-slate-400">ⓘ</span>
            <p className="text-sm font-medium text-slate-600">How fund release works</p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {[
              { n: '01', title: 'Fulfil the order', desc: 'Update the delivery status as you process and ship each order.' },
              { n: '02', title: 'Confirm delivery', desc: 'Mark the order Delivered to start the confirmation window.' },
              { n: '03', title: 'Receive your funds', desc: 'Funds release when the customer confirms, or the window ends.' },
            ].map(step => (
              <div key={step.n}>
                <p className="text-xs text-slate-400 mb-1">{step.n}</p>
                <p className="text-sm font-semibold text-slate-700">{step.title}</p>
                <p className="text-xs text-slate-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
