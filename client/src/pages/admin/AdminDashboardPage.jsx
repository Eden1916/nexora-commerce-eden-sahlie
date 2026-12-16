import { useEffect, useState } from 'react'
import api from '../../api/axios'
import { useLocation } from 'react-router-dom'
import { useNotifications } from '../../context/NotificationContext'
import { getOrderOverallStatus, orderToneClass } from '../../utils/orderStatus'
import { parseShippingAddress } from '../../utils/parseAddress'

const fundBadge = {
  HOLD: 'bg-slate-100 text-slate-600',
  RELEASE: 'bg-emerald-100 text-emerald-700',
  REFUND: 'bg-purple-100 text-purple-700',
}

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [disputes, setDisputes] = useState([])
  const [sellers, setSellers] = useState([])
  const [allOrders, setAllOrders] = useState([])
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ text: '', error: false })
  const [orderStatusFilter, setOrderStatusFilter] = useState('')
  const { refreshAdmin } = useNotifications()
  const location = useLocation()

  // Open the correct tab when navigating via hash (e.g. /admin#disputes)
  useEffect(() => {
    const hash = location.hash.replace('#', '')
    const valid = ['overview', 'sellers', 'disputes', 'orders']
    if (valid.includes(hash)) setTab(hash)
  }, [location.hash])

  async function fetchAll() {
    const [dash, disp, sell, orders] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/disputes'),
      api.get('/admin/sellers', { params: { status: 'PENDING' } }),
      api.get('/admin/orders'),
    ])
    setDashboard(dash.data.dashboard)
    setDisputes(disp.data.disputes)
    setSellers(sell.data.sellers)
    setAllOrders(orders.data.orders)
    setLoading(false)
    refreshAdmin()
  }

  useEffect(() => { fetchAll() }, [])

  function notify(text, error = false) {
    setMessage({ text, error })
    setTimeout(() => setMessage({ text: '', error: false }), 3000)
  }

  async function handleDispute(sellerOrderId, action) {
    const reason = prompt(`Reason for ${action}:`)
    if (reason === null) return
    try {
      await api.post(`/admin/disputes/${sellerOrderId}/${action}`, { reason })
      notify(`${action.charAt(0).toUpperCase() + action.slice(1)} applied`)
      fetchAll()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  async function cancelOrder(sellerOrderId) {
    const reason = prompt('Reason for cancellation (optional):')
    if (reason === null) return // user pressed Cancel on prompt
    try {
      await api.post(`/admin/orders/${sellerOrderId}/cancel`, { reason })
      notify('Order cancelled — stock restored and funds refunded')
      fetchAll()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  async function handleSellerApproval(id, action) {
    try {
      await api.patch(`/seller/${id}/${action}`)
      notify(`Seller ${action}d`)
      fetchAll()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  if (loading) return <p className="text-slate-400 py-16 text-center">Loading dashboard...</p>

  const { counts, fundLedger } = dashboard

  // Compute fund totals
  const held = fundLedger.filter(t => t.transactionType === 'HOLD').reduce((s, t) => s + Number(t.amount), 0)
  const released = fundLedger.filter(t => t.transactionType === 'RELEASE').reduce((s, t) => s + Number(t.amount), 0)
  const refunded = fundLedger.filter(t => t.transactionType === 'REFUND').reduce((s, t) => s + Number(t.amount), 0)
  const totalRevenue = held

  // Filter orders by delivery status (matches any seller order with that status)
  const filteredOrders = orderStatusFilter
    ? allOrders.filter(order => order.sellerOrders.some(so => so.deliveryStatus === orderStatusFilter))
    : allOrders

  const navItems = [
    { key: 'overview', icon: '⊞', label: 'Overview' },
    { key: 'sellers', icon: '👤', label: 'Sellers' },
    { key: 'disputes', icon: 'ⓘ', label: 'Disputes' },
    { key: 'orders', icon: '🏠', label: 'Orders' },
  ]

  return (
    <div className="flex gap-5">
      {/* Left sidebar */}
      <aside className="w-44 shrink-0">
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-3">
          <div className="flex items-center gap-2 mb-4 p-2 bg-slate-50 rounded-lg">
            <div className="w-8 h-8 bg-slate-800 rounded-lg flex items-center justify-center text-xs font-bold text-white">⊞</div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Admin workspace</p>
              <p className="text-xs text-slate-400">Nexora Commerce</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 uppercase tracking-wide px-2 mb-2">Management</p>
          <nav className="space-y-1">
            {navItems.map(item => (
              <button key={item.key} onClick={() => setTab(item.key)}
                className={`w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition ${tab === item.key ? 'bg-slate-100 text-slate-800 font-medium' : 'text-slate-500 hover:bg-slate-50'}`}>
                <span>{item.icon}</span>
                {item.label}
                {item.key === 'disputes' && disputes.length > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{disputes.length}</span>
                )}
                {item.key === 'sellers' && sellers.length > 0 && (
                  <span className="ml-auto bg-amber-500 text-white text-xs px-1.5 py-0.5 rounded-full">{sellers.length}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="mt-6 p-2 border-t border-slate-100 pt-4 flex items-center gap-2">
            <div className="w-7 h-7 bg-slate-200 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">AD</div>
            <div>
              <p className="text-xs font-medium text-slate-700">Administrator</p>
              <p className="text-xs text-slate-400">Admin account</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1">
        {message.text && (
          <div className={`text-sm px-4 py-3 rounded-lg mb-4 ${message.error ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
            {message.text}
          </div>
        )}

        {/* Overview */}
        {tab === 'overview' && (
          <div>
            <div className="flex justify-between items-start mb-5">
              <div>
                <h1 className="text-xl font-bold text-slate-800">Marketplace overview</h1>
                <p className="text-sm text-slate-400">A high-level view of your marketplace.</p>
              </div>
            </div>

            {/* 4 stat cards */}
            <div className="grid grid-cols-4 gap-4 mb-5">
              {[
                { label: 'Users', value: counts.users, icon: '👤' },
                { label: 'Sellers', value: counts.approvedSellers, icon: '👤' },
                { label: 'Products', value: counts.products, icon: '⊞' },
                { label: 'Orders', value: counts.orders, icon: '🏠' },
              ].map(stat => (
                <div key={stat.label} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
                  <div className="flex justify-between items-start">
                    <p className="text-xs text-slate-400">{stat.label}</p>
                    <span className="text-slate-300">{stat.icon}</span>
                  </div>
                  <p className="text-3xl font-bold text-slate-800 mt-1">{stat.value}</p>
                  <p className="text-xs text-slate-400">Total {stat.label.toLowerCase()}</p>
                </div>
              ))}
            </div>

            {/* Revenue + Funds overview */}
            <div className="grid grid-cols-2 gap-4 mb-5">
              <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
                <p className="text-sm font-semibold text-slate-700 mb-2">Total revenue</p>
                <p className="text-3xl font-bold text-slate-800">${totalRevenue.toFixed(2)}</p>
                <p className="text-xs text-slate-400 mt-1">Across all marketplace orders</p>
                <div className="mt-3 flex gap-1">
                  {[...Array(10)].map((_, i) => (
                    <div key={i} className={`flex-1 rounded h-6 ${i < 7 ? 'bg-slate-700' : 'bg-slate-800'}`} style={{ height: `${20 + i * 4}px` }} />
                  ))}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
                <p className="text-sm font-semibold text-slate-700 mb-3">Funds overview</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-500 inline-block"></span> Held</p>
                    <p className="text-xl font-bold text-slate-800">${(held - released - refunded).toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span> Released</p>
                    <p className="text-xl font-bold text-slate-800">${released.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500 inline-block"></span> Refunded</p>
                    <p className="text-xl font-bold text-slate-800">${refunded.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block"></span> Disputed</p>
                    <p className="text-xl font-bold text-slate-800">{disputes.length}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400 mt-2">Simulated escrow balances across all sellers</p>
              </div>
            </div>

            {/* Fund Ledger table */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-700">Fund Ledger</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-left">Amount</th>
                      <th className="px-4 py-3 text-left">Store</th>
                      <th className="px-4 py-3 text-left">By</th>
                      <th className="px-4 py-3 text-left">Reason</th>
                      <th className="px-4 py-3 text-left">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fundLedger.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No transactions yet.</td></tr>
                    )}
                    {fundLedger.map(tx => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${fundBadge[tx.transactionType]}`}>
                            {tx.transactionType}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">${Number(tx.amount).toFixed(2)}</td>
                        <td className="px-4 py-3 text-slate-600">{tx.sellerOrder?.sellerProfile?.storeName}</td>
                        <td className="px-4 py-3 text-slate-500 text-xs">{tx.creator?.name} <span className="text-slate-400">({tx.creator?.role})</span></td>
                        <td className="px-4 py-3 text-slate-400 text-xs max-w-xs truncate">{tx.reason || '—'}</td>
                        <td className="px-4 py-3 text-slate-400 text-xs">{new Date(tx.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Sellers — Approval table (Figure 10) */}
        {tab === 'sellers' && (
          <div>
            <div className="flex justify-between items-center mb-5">
              <div>
                <h1 className="text-xl font-bold text-slate-800">Seller Applications</h1>
                <p className="text-sm text-slate-400">Review new stores before they join the marketplace.</p>
              </div>
              <span className="text-xs bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-medium">
                {sellers.length} pending review
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-5">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Store</th>
                    <th className="px-4 py-3 text-left">Owner</th>
                    <th className="px-4 py-3 text-left">Email</th>
                    <th className="px-4 py-3 text-left">Applied date</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellers.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No pending applications.</td></tr>
                  )}
                  {sellers.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{s.storeName}</td>
                      <td className="px-4 py-3 text-slate-600">{s.user.name}</td>
                      <td className="px-4 py-3 text-slate-500">{s.user.email}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs">{new Date(s.user.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Pending</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button onClick={() => handleSellerApproval(s.id, 'approve')}
                            className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg hover:bg-slate-900 font-medium">
                            Approve
                          </button>
                          <button onClick={() => handleSellerApproval(s.id, 'reject')}
                            className="text-xs border border-slate-200 text-slate-500 px-3 py-1.5 rounded-lg hover:bg-slate-50 font-medium">
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-slate-400 mb-5">Showing {sellers.length} seller application{sellers.length !== 1 ? 's' : ''}</p>

            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <p className="text-xs text-slate-400 flex items-center gap-1 mb-3">
                <span>ⓘ</span> Seller accounts need admin approval before they can list products and accept orders.
              </p>
              <div className="text-center py-4">
                <p className="font-semibold text-slate-700">A considered marketplace.</p>
                <p className="text-sm text-slate-400 mt-1">Review each application to keep Nexora Commerce a trusted place to buy and sell.</p>
                <div className="flex justify-center gap-6 mt-3 text-xs text-slate-500">
                  <span>✓ Verify store information</span>
                  <span>✓ Review owner details</span>
                  <span>✓ Approve or reject the application</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Disputes (Figure 11) */}
        {tab === 'disputes' && (
          <div>
            <div className="flex justify-between items-center mb-5">
              <div>
                <h1 className="text-xl font-bold text-slate-800">Disputes</h1>
                <p className="text-sm text-slate-400">Resolve order issues and determine where held funds go.</p>
              </div>
              <span className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded-full font-medium">
                {disputes.length} open dispute{disputes.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Order</th>
                    <th className="px-4 py-3 text-left">Customer</th>
                    <th className="px-4 py-3 text-left">Seller</th>
                    <th className="px-4 py-3 text-left">Reason</th>
                    <th className="px-4 py-3 text-left">Opened</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {disputes.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No open disputes.</td></tr>
                  )}
                  {disputes.map(so => (
                    <tr key={so.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">#{so.order.id.slice(-3)}</td>
                      <td className="px-4 py-3 text-slate-600">{so.order.customer.name}</td>
                      <td className="px-4 py-3 text-slate-600">{so.sellerProfile?.storeName}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs max-w-32 truncate">{so.issueReason}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs">{new Date(so.issueReportedAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Open</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1.5">
                          <button onClick={() => handleDispute(so.id, 'release')}
                            className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg hover:bg-slate-900 font-medium text-left">
                            Release to seller
                          </button>
                          <button onClick={() => handleDispute(so.id, 'refund')}
                            className="text-xs border border-slate-200 text-slate-500 px-3 py-1.5 rounded-lg hover:bg-slate-50 font-medium text-left">
                            Refund customer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {disputes.length > 0 && (
              <>
                <p className="text-xs text-slate-400 mb-4">Showing {disputes.length} dispute{disputes.length !== 1 ? 's' : ''} · Funds remain held until a decision is made.</p>
                <p className="text-xs text-slate-400 flex items-center gap-1 mb-4">
                  <span>ⓘ</span> A confirmation dialog appears before applying the decision.
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 flex items-start gap-3">
                    <span className="text-slate-400 text-lg">🏠</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-700">Release to seller</p>
                      <p className="text-xs text-slate-400">Confirm the order was fulfilled and release the held funds to the seller.</p>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 flex items-start gap-3">
                    <span className="text-slate-400 text-lg">👤</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-700">Refund customer</p>
                      <p className="text-xs text-slate-400">Resolve the issue in the customer's favor and return the held funds.</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Orders */}
        {tab === 'orders' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h1 className="text-xl font-bold text-slate-800">All Orders</h1>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-400">Filter by delivery status:</label>
                <select
                  value={orderStatusFilter}
                  onChange={e => setOrderStatusFilter(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-300">
                  <option value="">All statuses</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>
            <div className="space-y-4">
              {filteredOrders.length === 0 && (
                <div className="bg-white rounded-xl border border-slate-100 p-8 text-center text-slate-400">No orders match the selected filter.</div>
              )}
              {filteredOrders.map(order => (
                <div key={order.id} className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                  {/* Order header */}
                  <div className="flex justify-between items-center px-4 py-3 bg-slate-50 border-b border-slate-100">
                    <div className="flex items-center gap-4 flex-wrap">
                      <span className="font-semibold text-slate-800 text-sm">#{order.id.slice(-6)}</span>
                      <span className="text-xs text-slate-400">{order.customer.name} · {order.customer.email}</span>
                      <span className="text-xs text-slate-400">{new Date(order.createdAt).toLocaleDateString()}</span>
                      {(() => {
                        const { name, address, phone } = parseShippingAddress(order.shippingAddress)
                        return (
                          <span className="text-xs text-slate-500">
                            {name && <span className="font-medium">{name}</span>}
                            {address && <span> · {address}</span>}
                            {phone && <span> · 📞 {phone}</span>}
                          </span>
                        )
                      })()}
                      {(() => {
                        const overall = getOrderOverallStatus(order.sellerOrders)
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
                    <div className="flex items-center gap-3">
                      <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">{order.payment?.status}</span>
                      <span className="font-bold text-slate-800 text-sm">${Number(order.totalAmount).toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Per-seller rows */}
                  <table className="w-full text-sm">
                    <thead className="text-slate-400 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-2 text-left">Store</th>
                        <th className="px-4 py-2 text-left">Items</th>
                        <th className="px-4 py-2 text-left">Subtotal</th>
                        <th className="px-4 py-2 text-left">Delivery</th>
                        <th className="px-4 py-2 text-left">Funds</th>
                        <th className="px-4 py-2 text-left">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {order.sellerOrders.map(so => (
                        <tr key={so.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2 font-medium text-slate-700">{so.sellerProfile?.storeName}</td>
                          <td className="px-4 py-2 text-slate-500 text-xs">
                            {so.orderItems.map(i => `${i.product.name} ×${i.quantity}`).join(', ')}
                          </td>
                          <td className="px-4 py-2 text-slate-700">${Number(so.subtotal).toFixed(2)}</td>
                          <td className="px-4 py-2">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              so.deliveryStatus === 'PROCESSING' ? 'bg-amber-100 text-amber-700' :
                              so.deliveryStatus === 'SHIPPED' ? 'bg-blue-100 text-blue-700' :
                              so.deliveryStatus === 'DELIVERED' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-red-100 text-red-600'
                            }`}>{so.deliveryStatus}</span>
                          </td>
                          <td className="px-4 py-2">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                              so.fundStatus === 'HELD' ? 'bg-slate-100 text-slate-600' :
                              so.fundStatus === 'RELEASED' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-purple-100 text-purple-700'
                            }`}>{so.fundStatus}</span>
                          </td>
                          <td className="px-4 py-2">
                            {so.deliveryStatus === 'PROCESSING' && so.fundStatus === 'HELD' && (
                              <button
                                onClick={() => cancelOrder(so.id)}
                                className="text-xs border border-red-200 text-red-500 px-3 py-1 rounded-lg hover:bg-red-50 font-medium"
                              >
                                Cancel order
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
