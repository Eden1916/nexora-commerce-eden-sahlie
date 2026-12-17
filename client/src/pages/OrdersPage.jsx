import { useEffect, useState } from 'react'
import api from '../api/axios'
import { useNotifications } from '../context/NotificationContext'
import { getOrderOverallStatus, orderToneClass, deliveryStatusClass } from '../utils/orderStatus'
import { parseShippingAddress } from '../utils/parseAddress'

const statusStep = { PROCESSING: 0, SHIPPED: 1, DELIVERED: 2 }
const fundStyle = {
  HELD: 'bg-slate-100 text-slate-600',
  RELEASED: 'bg-emerald-100 text-emerald-700',
  REFUNDED: 'bg-purple-100 text-purple-700',
}

function DeliveryTimeline({ status }) {
  const steps = ['Processing', 'Shipped', 'Delivered']
  const current = statusStep[status] ?? 0
  return (
    <div className="flex items-center gap-0 my-2">
      {steps.map((s, i) => (
        <div key={s} className="flex items-center">
          <div className="flex items-center gap-1">
            <div className={`w-4 h-4 rounded-sm border flex items-center justify-center text-xs ${i <= current ? 'bg-slate-700 border-slate-700 text-white' : 'border-slate-300 text-slate-300'}`}>
              {i <= current ? '✓' : ''}
            </div>
            <span className={`text-xs ${i <= current ? 'text-slate-600' : 'text-slate-300'}`}>{s}</span>
          </div>
          {i < steps.length - 1 && (
            <div className={`w-16 h-px mx-1 ${i < current ? 'bg-slate-500' : 'bg-slate-200'}`} />
          )}
        </div>
      ))}
    </div>
  )
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ text: '', error: false })
  const [disputeReason, setDisputeReason] = useState({})
  const { markOrdersSeen } = useNotifications()

  async function fetchOrders() {
    const r = await api.get('/orders/my')
    setOrders(r.data.orders)
    setLoading(false)
    // Opening the Orders page marks all current statuses as seen
    markOrdersSeen(r.data.orders)
    if (r.data.orders.length > 0 && !selectedOrder) {
      setSelectedOrder(r.data.orders[0])
    }
  }

  useEffect(() => { fetchOrders() }, [])

  function notify(text, error = false) {
    setMessage({ text, error })
    setTimeout(() => setMessage({ text: '', error: false }), 3000)
  }

  async function confirmReceipt(sellerOrderId) {
    try {
      await api.post(`/orders/seller-orders/${sellerOrderId}/confirm`, {})
      notify('Receipt confirmed — funds released to seller!')
      fetchOrders()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  async function submitDispute(sellerOrderId) {
    const reason = disputeReason[sellerOrderId] || ''
    if (!reason.trim()) return
    try {
      await api.post(`/orders/seller-orders/${sellerOrderId}/report`, { reason })
      notify('Issue reported — admin will review.')
      setDisputeReason(prev => ({ ...prev, [sellerOrderId]: '' }))
      fetchOrders()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  if (loading) return <p className="text-slate-400 py-16 text-center">Loading orders...</p>

  const displayOrder = selectedOrder ? orders.find(o => o.id === selectedOrder.id) || orders[0] : orders[0]

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800 mb-1">My orders</h1>
      <p className="text-slate-400 text-sm mb-6">Follow your orders from checkout to your doorstep.</p>

      {message.text && (
        <div className={`text-sm px-4 py-3 rounded-lg mb-4 ${message.error ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
          {message.text}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-100">
          <p className="text-slate-400">No orders yet.</p>
        </div>
      ) : (
        <div className="flex gap-5">
          {/* Left sidebar — order list */}
          <div className="w-56 shrink-0 space-y-2">
            {orders.map(order => {
              const isSelected = displayOrder?.id === order.id
              const overall = getOrderOverallStatus(order.sellerOrders)
              return (
                <div key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className={`bg-white rounded-xl border p-3 cursor-pointer hover:border-slate-300 transition ${isSelected ? 'border-slate-400 shadow-sm' : 'border-slate-100'}`}>
                  <div className="flex justify-between items-start">
                    <p className="text-sm font-semibold text-slate-800">Order #{order.id.slice(-3)}</p>
                    <span className="text-xs">›</span>
                  </div>
                  <p className="text-xs text-slate-400">{new Date(order.createdAt).toLocaleDateString()} · {order.sellerOrders.length} seller{order.sellerOrders.length !== 1 ? 's' : ''}</p>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full inline-block ${orderToneClass[overall.tone]}`}>
                      {overall.label}
                    </span>
                    {overall.disputeOpen && (
                      <span className="text-xs px-2 py-0.5 rounded-full inline-block bg-red-50 text-red-600 border border-red-100">Dispute open</span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-slate-800 mt-1">${Number(order.totalAmount).toFixed(2)}</p>
                </div>
              )
            })}
          </div>

          {/* Right — Order detail */}
          {displayOrder && (
            <div className="flex-1 bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="font-bold text-slate-800">Order #{displayOrder.id.slice(-3)}</h2>
                    <span className="text-xs text-slate-400">Placed {new Date(displayOrder.createdAt).toLocaleDateString()}</span>
                    {(() => {
                      const overall = getOrderOverallStatus(displayOrder.sellerOrders)
                      return (
                        <>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${orderToneClass[overall.tone]}`}>
                            {overall.label}{overall.detail ? ` · ${overall.detail}` : ''}
                          </span>
                          {overall.disputeOpen && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-100">Dispute open</span>
                          )}
                        </>
                      )
                    })()}
                  </div>
                  {(() => {
                    const { name, address, phone } = parseShippingAddress(displayOrder.shippingAddress)
                    return (
                      <div className="mt-2 text-xs text-slate-500 space-y-0.5">
                        {name    && <p><span className="font-medium text-slate-600">Name:</span> {name}</p>}
                        {address && <p><span className="font-medium text-slate-600">Address:</span> {address}</p>}
                        {phone   && <p><span className="font-medium text-slate-600">Phone:</span> {phone}</p>}
                      </div>
                    )
                  })()}
                </div>
              </div>

              <div className="space-y-5">
                {displayOrder.sellerOrders.map(so => (
                  <div key={so.id} className="border border-slate-100 rounded-xl p-4">
                    <div className="flex justify-between items-center mb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-700 text-sm">{so.sellerProfile?.storeName}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${deliveryStatusClass[so.deliveryStatus] || 'bg-slate-100 text-slate-600'}`}>
                          {so.deliveryStatus}
                        </span>
                      </div>
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${fundStyle[so.fundStatus]}`}>
                        Funds: {so.fundStatus}
                      </span>
                    </div>

                    {/* Items */}
                    <div className="flex gap-4 mb-3 flex-wrap">
                      {so.orderItems.map(item => (
                        <div key={item.id} className="flex items-center gap-2">
                          <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center text-slate-300">
                            {item.product.imageUrl ? (
                              <img src={item.product.imageUrl} alt={item.product.name} className="w-12 h-12 object-cover rounded-lg" />
                            ) : (
                              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                              </svg>
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-slate-700">{item.product.name}</p>
                            <p className="text-xs text-slate-400">Qty: {item.quantity} · ${Number(item.unitPrice).toFixed(2)}</p>
                          </div>
                        </div>
                      ))}
                      <div className="ml-auto text-right">
                        <p className="text-xs text-slate-400">Subtotal</p>
                        <p className="font-bold text-slate-800">${Number(so.subtotal).toFixed(2)}</p>
                      </div>
                    </div>

                    {/* Delivery timeline */}
                    <DeliveryTimeline status={so.deliveryStatus} />

                    {/* Actions */}
                    {so.issueReportedAt ? (
                      so.fundStatus === 'HELD' ? (
                        <div className="mt-2 bg-amber-50 border border-amber-100 text-amber-700 text-xs px-3 py-2 rounded-lg">
                          ⚠️ Issue reported — pending admin review
                        </div>
                      ) : so.fundStatus === 'RELEASED' ? (
                        <div className="mt-2 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs px-3 py-2 rounded-lg">
                          ✓ Issue resolved — funds were released to the seller
                        </div>
                      ) : so.fundStatus === 'REFUNDED' ? (
                        <div className="mt-2 bg-purple-50 border border-purple-100 text-purple-700 text-xs px-3 py-2 rounded-lg">
                          ✓ Issue resolved — you were refunded
                        </div>
                      ) : null
                    ) : (
                      <>
                        {['SHIPPED', 'DELIVERED'].includes(so.deliveryStatus) && so.fundStatus === 'HELD' && (
                          <div className="flex gap-2 mt-2">
                            <button onClick={() => confirmReceipt(so.id)}
                              className="text-xs bg-slate-700 text-white px-4 py-1.5 rounded-lg hover:bg-slate-800 font-medium">
                              Received
                            </button>
                            <button
                              onClick={() => setDisputeReason(prev => ({ ...prev, [so.id]: prev[so.id] === undefined ? '' : undefined }))}
                              className="text-xs border border-slate-200 text-slate-600 px-4 py-1.5 rounded-lg hover:bg-slate-50 font-medium">
                              Open Dispute
                            </button>
                          </div>
                        )}

                        {/* Inline dispute form */}
                        {disputeReason[so.id] !== undefined && (
                          <div className="mt-3 border border-slate-200 rounded-xl p-4 bg-slate-50">
                            <p className="text-sm font-medium text-slate-700 mb-1">Have an issue? Open a dispute</p>
                            <p className="text-xs text-slate-400 mb-2">Tell us what went wrong with your order.</p>
                            <label className="text-xs text-slate-500 block mb-1">Reason</label>
                            <div className="flex gap-2">
                              <input type="text" placeholder="Describe the issue with your order..."
                                value={disputeReason[so.id] || ''}
                                onChange={e => setDisputeReason(prev => ({ ...prev, [so.id]: e.target.value }))}
                                className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
                              <button onClick={() => submitDispute(so.id)}
                                className="text-xs bg-slate-700 text-white px-4 py-1.5 rounded-lg hover:bg-slate-800">
                                Submit
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
