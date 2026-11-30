import { useEffect, useState } from 'react'
import api from '../api/axios'

const statusColor = {
  PROCESSING: 'bg-yellow-100 text-yellow-700',
  SHIPPED: 'bg-blue-100 text-blue-700',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-red-100 text-red-700',
}

const fundColor = {
  HELD: 'bg-gray-100 text-gray-600',
  RELEASED: 'bg-green-100 text-green-700',
  REFUNDED: 'bg-purple-100 text-purple-700',
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  async function fetchOrders() {
    const r = await api.get('/orders/my')
    setOrders(r.data.orders)
    setLoading(false)
  }

  useEffect(() => { fetchOrders() }, [])

  async function confirmReceipt(sellerOrderId) {
    try {
      await api.post(`/orders/seller-orders/${sellerOrderId}/confirm`, {})
      setMessage('Receipt confirmed — funds released!')
      fetchOrders()
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed')
    }
  }

  async function reportIssue(sellerOrderId) {
    const reason = prompt('Describe the issue:')
    if (!reason) return
    try {
      await api.post(`/orders/seller-orders/${sellerOrderId}/report`, { reason })
      setMessage('Issue reported — admin will review.')
      fetchOrders()
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed')
    }
  }

  if (loading) return <p className="text-gray-400">Loading orders...</p>

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">My Orders</h1>
      {message && <p className="text-green-600 text-sm mb-4">{message}</p>}

      {orders.length === 0 ? (
        <p className="text-gray-400">No orders yet.</p>
      ) : (
        <div className="space-y-6">
          {orders.map(order => (
            <div key={order.id} className="bg-white rounded-xl shadow p-5">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="text-xs text-gray-400 font-mono">{order.id}</p>
                  <p className="text-xs text-gray-500">{new Date(order.createdAt).toLocaleDateString()}</p>
                  <p className="text-sm text-gray-600 mt-1">{order.shippingAddress}</p>
                </div>
                <span className="text-lg font-bold text-indigo-700">${Number(order.totalAmount).toFixed(2)}</span>
              </div>

              <div className="space-y-3">
                {order.sellerOrders.map(so => (
                  <div key={so.id} className="border rounded-lg p-3">
                    <div className="flex justify-between items-center mb-2">
                      <p className="text-sm font-medium text-gray-700">{so.sellerProfile?.storeName}</p>
                      <div className="flex gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[so.deliveryStatus]}`}>
                          {so.deliveryStatus}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${fundColor[so.fundStatus]}`}>
                          {so.fundStatus}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-gray-500 space-y-0.5 mb-3">
                      {so.orderItems.map(item => (
                        <p key={item.id}>{item.product.name} × {item.quantity} @ ${Number(item.unitPrice).toFixed(2)}</p>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      {['SHIPPED', 'DELIVERED'].includes(so.deliveryStatus) &&
                        so.fundStatus === 'HELD' &&
                        !so.issueReportedAt && (
                        <>
                          <button
                            onClick={() => confirmReceipt(so.id)}
                            className="text-xs bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700"
                          >
                            Confirm Receipt
                          </button>
                          <button
                            onClick={() => reportIssue(so.id)}
                            className="text-xs bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600"
                          >
                            Report Issue
                          </button>
                        </>
                      )}
                      {so.issueReportedAt && (
                        <span className="text-xs text-orange-500 font-medium">⚠️ Issue reported — pending admin review</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
