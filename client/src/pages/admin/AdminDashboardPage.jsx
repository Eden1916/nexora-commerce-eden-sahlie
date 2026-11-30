import { useEffect, useState } from 'react'
import api from '../../api/axios'

const fundBadge = {
  HOLD: 'bg-gray-100 text-gray-600',
  RELEASE: 'bg-green-100 text-green-700',
  REFUND: 'bg-purple-100 text-purple-700',
}

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [disputes, setDisputes] = useState([])
  const [sellers, setSellers] = useState([])
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  async function fetchAll() {
    const [dash, disp, sell] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/disputes'),
      api.get('/admin/sellers?status=PENDING'),
    ])
    setDashboard(dash.data.dashboard)
    setDisputes(disp.data.disputes)
    setSellers(sell.data.sellers)
    setLoading(false)
  }

  useEffect(() => { fetchAll() }, [])

  async function handleDispute(sellerOrderId, action) {
    const reason = prompt(`Reason for ${action}:`)
    if (reason === null) return
    try {
      await api.post(`/admin/disputes/${sellerOrderId}/${action}`, { reason })
      setMessage(`${action} applied successfully`)
      fetchAll()
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed')
    }
  }

  async function handleSellerApproval(id, action) {
    try {
      await api.patch(`/seller/${id}/${action}`)
      setMessage(`Seller ${action}d`)
      fetchAll()
      setTimeout(() => setMessage(''), 3000)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed')
    }
  }

  if (loading) return <p className="text-gray-400">Loading dashboard...</p>

  const { counts, fundLedger } = dashboard

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Admin Dashboard</h1>
      {message && <p className="text-green-600 text-sm mb-4">{message}</p>}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Users', value: counts.users },
          { label: 'Approved Sellers', value: counts.approvedSellers },
          { label: 'Products', value: counts.products },
          { label: 'Orders', value: counts.orders },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded-xl shadow p-4 text-center">
            <p className="text-3xl font-bold text-indigo-700">{stat.value}</p>
            <p className="text-sm text-gray-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-5 border-b pb-2">
        {['overview', 'disputes', 'sellers'].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium capitalize ${tab === t ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            {t}
            {t === 'disputes' && disputes.length > 0 && (
              <span className="ml-1.5 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{disputes.length}</span>
            )}
            {t === 'sellers' && sellers.length > 0 && (
              <span className="ml-1.5 bg-orange-400 text-white text-xs px-1.5 py-0.5 rounded-full">{sellers.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Overview — Fund Ledger */}
      {tab === 'overview' && (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-left">Amount</th>
                <th className="px-4 py-3 text-left">Store</th>
                <th className="px-4 py-3 text-left">By</th>
                <th className="px-4 py-3 text-left">Reason</th>
                <th className="px-4 py-3 text-left">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {fundLedger.map(tx => (
                <tr key={tx.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${fundBadge[tx.transactionType]}`}>
                      {tx.transactionType}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-indigo-700">${Number(tx.amount).toFixed(2)}</td>
                  <td className="px-4 py-3 text-gray-600">{tx.sellerOrder?.sellerProfile?.storeName}</td>
                  <td className="px-4 py-3 text-gray-500">{tx.creator?.name} <span className="text-xs text-gray-400">({tx.creator?.role})</span></td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{tx.reason || '—'}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{new Date(tx.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {fundLedger.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No transactions yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Disputes */}
      {tab === 'disputes' && (
        <div className="space-y-4">
          {disputes.length === 0 && <p className="text-gray-400">No open disputes.</p>}
          {disputes.map(so => (
            <div key={so.id} className="bg-white rounded-xl shadow p-5">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className="font-medium text-gray-800">{so.sellerProfile?.storeName}</p>
                  <p className="text-xs text-gray-500">Customer: {so.order.customer.name} ({so.order.customer.email})</p>
                  <p className="text-xs text-gray-400">{so.order.shippingAddress}</p>
                </div>
                <span className="text-sm font-bold text-indigo-700">${Number(so.subtotal).toFixed(2)}</span>
              </div>
              <p className="text-xs text-orange-600 font-medium mb-1">
                Issue reported: {new Date(so.issueReportedAt).toLocaleDateString()}
              </p>
              <p className="text-sm text-gray-600 mb-3 italic">"{so.issueReason}"</p>
              <div className="text-xs text-gray-500 mb-3 space-y-0.5">
                {so.orderItems.map(item => (
                  <p key={item.id}>{item.product.name} × {item.quantity}</p>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleDispute(so.id, 'release')}
                  className="text-xs bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700"
                >
                  Release to Seller
                </button>
                <button
                  onClick={() => handleDispute(so.id, 'refund')}
                  className="text-xs bg-purple-600 text-white px-3 py-1 rounded-lg hover:bg-purple-700"
                >
                  Refund Customer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pending Sellers */}
      {tab === 'sellers' && (
        <div className="space-y-3">
          {sellers.length === 0 && <p className="text-gray-400">No pending applications.</p>}
          {sellers.map(s => (
            <div key={s.id} className="bg-white rounded-xl shadow p-4 flex justify-between items-center">
              <div>
                <p className="font-medium text-gray-800">{s.storeName}</p>
                <p className="text-xs text-gray-500">{s.user.name} · {s.user.email}</p>
                {s.description && <p className="text-xs text-gray-400 mt-1">{s.description}</p>}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleSellerApproval(s.id, 'approve')}
                  className="text-xs bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700"
                >
                  Approve
                </button>
                <button
                  onClick={() => handleSellerApproval(s.id, 'reject')}
                  className="text-xs bg-red-500 text-white px-3 py-1 rounded-lg hover:bg-red-600"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
