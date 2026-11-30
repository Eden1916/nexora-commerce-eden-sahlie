import { useEffect, useState } from 'react'
import api from '../../api/axios'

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

export default function SellerOrdersPage() {
  const [sellerOrders, setSellerOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  async function fetchOrders() {
    const r = await api.get('/orders/seller')
    setSellerOrders(r.data.sellerOrders)
    setLoading(false)
  }

  useEffect(() => { fetchOrders() }, [])

  async function updateStatus(id, deliveryStatus) {
    try {
      await api.patch(`/orders/seller-orders/${id}/status`, { deliveryStatus })
      setMessage(`Marked as ${deliveryStatus}`)
      fetchOrders()
      setTimeout(() => setMessage(''), 2500)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed')
    }
  }

  if (loading) return <p className="text-gray-400">Loading orders...</p>

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">My Orders</h1>
      {message && <p className="text-green-600 text-sm mb-4">{message}</p>}

      {sellerOrders.length === 0 ? (
        <p className="text-gray-400">No orders yet.</p>
      ) : (
        <div className="space-y-4">
          {sellerOrders.map(so => (
            <div key={so.id} className="bg-white rounded-xl shadow p-5">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="text-xs text-gray-400 font-mono">{so.id}</p>
                  <p className="text-sm text-gray-600 mt-1">
                    Customer: <span className="font-medium">{so.order.customer.name}</span> ({so.order.customer.email})
                  </p>
                  <p className="text-xs text-gray-400">{so.order.shippingAddress}</p>
                  <p className="text-xs text-gray-400">{new Date(so.order.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex gap-2 flex-col items-end">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[so.deliveryStatus]}`}>
                    {so.deliveryStatus}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${fundColor[so.fundStatus]}`}>
                    {so.fundStatus}
                  </span>
                </div>
              </div>

              <div className="text-xs text-gray-500 space-y-0.5 mb-3 border-t pt-2">
                {so.orderItems.map(item => (
                  <p key={item.id}>{item.product.name} × {item.quantity}</p>
                ))}
              </div>

              <p className="text-sm font-bold text-indigo-700 mb-3">Subtotal: ${Number(so.subtotal).toFixed(2)}</p>

              {so.issueReportedAt && (
                <p className="text-xs text-orange-500 font-medium mb-2">⚠️ Issue reported: {so.issueReason}</p>
              )}

              <div className="flex gap-2">
                {so.deliveryStatus === 'PROCESSING' && (
                  <button
                    onClick={() => updateStatus(so.id, 'SHIPPED')}
                    className="text-xs bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700"
                  >
                    Mark Shipped
                  </button>
                )}
                {so.deliveryStatus === 'SHIPPED' && (
                  <button
                    onClick={() => updateStatus(so.id, 'DELIVERED')}
                    className="text-xs bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700"
                  >
                    Mark Delivered
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
