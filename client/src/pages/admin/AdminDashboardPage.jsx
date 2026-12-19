import { useEffect, useState } from 'react'
import api from '../../api/axios'
import { useLocation } from 'react-router-dom'
import { useNotifications } from '../../context/NotificationContext'
import { getOrderOverallStatus, orderToneClass } from '../../utils/orderStatus'
import { parseShippingAddress } from '../../utils/parseAddress'
import ConfirmModal from '../../components/ConfirmModal'

const fundBadge = {
  HOLD: 'bg-slate-100 text-slate-600',
  RELEASE: 'bg-emerald-100 text-emerald-700',
  REFUND: 'bg-purple-100 text-purple-700',
}

function daysSince(dateStr) {
  if (!dateStr) return 0
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24))
}

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null)
  const [disputes, setDisputes] = useState([])
  const [sellers, setSellers] = useState([])
  const [allOrders, setAllOrders] = useState([])
  const [adminProducts, setAdminProducts] = useState([])
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ text: '', error: false })
  const [orderStatusFilter, setOrderStatusFilter] = useState('')
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState('')
  const [productSearch, setProductSearch] = useState('')
  const [productStatusFilter, setProductStatusFilter] = useState('')
  const [modal, setModal] = useState(null)
  const [revokeTarget, setRevokeTarget] = useState(null) // { seller, totalProducts, orderedCount }
  const { refreshAdmin } = useNotifications()
  const location = useLocation()

  // Open the correct tab when navigating via hash (e.g. /admin#disputes)
  useEffect(() => {
    const hash = location.hash.replace('#', '')
    const valid = ['overview', 'sellers', 'disputes', 'orders', 'review', 'products']
    if (valid.includes(hash)) setTab(hash)
  }, [location.hash])

  async function fetchAll() {
    try {
      const [dash, disp, sell, orders, prods] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/disputes'),
        api.get('/admin/sellers'),
        api.get('/admin/orders'),
        api.get('/admin/products'),
      ])
      setDashboard(dash.data.dashboard)
      setDisputes(disp.data.disputes)
      setSellers(sell.data.sellers)
      setAllOrders(orders.data.orders)
      setAdminProducts(prods.data.products)
      refreshAdmin()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to load dashboard data', true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchAll() }, [])

  function notify(text, error = false) {
    setMessage({ text, error })
    setTimeout(() => setMessage({ text: '', error: false }), 4000)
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
    if (reason === null) return
    try {
      await api.post(`/admin/orders/${sellerOrderId}/cancel`, { reason })
      notify('Order cancelled — stock restored and funds refunded')
      fetchAll()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  async function releaseOrder(sellerOrderId) {
    const reason = prompt('Reason for release:')
    if (reason === null) return
    try {
      await api.post(`/admin/disputes/${sellerOrderId}/release`, { reason })
      notify('Funds released to seller')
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

  async function revokeSellerWithProducts(seller, productAction) {
    setRevokeTarget(null)
    try {
      const r = await api.post(`/admin/sellers/${seller.id}/revoke`, { productAction })
      const { hidden, deleted, kept } = r.data.summary
      setModal({
        variant: 'info',
        title: 'Seller revoked',
        message: `${seller.storeName} has been revoked. Products: ${hidden} hidden, ${deleted} deleted, ${kept} left visible.`,
        primaryLabel: 'OK',
        secondaryLabel: null,
        onPrimary: closeModal,
      })
      fetchAll()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to revoke seller', true)
    }
  }

  function openRevokeDialog(seller) {
    const total = adminProducts.filter(p => {
      return p.sellerProfile?.storeName === seller.storeName
    })
    const ordered = total.filter(p => p._count?.orderItems > 0).length
    const unordered = total.length - ordered
    setRevokeTarget({ seller, totalProducts: total.length, orderedCount: ordered, unorderedCount: unordered })
  }

  async function setVisibility(productId, status) {
    try {
      await api.patch(`/admin/products/${productId}/visibility`, { status })
      notify(`Product ${status === 'HIDDEN' ? 'hidden' : 'made visible'}`)
      fetchAll()
    } catch (err) {
      notify(err.response?.data?.message || 'Failed', true)
    }
  }

  if (loading) return <p className="text-slate-400 py-16 text-center">Loading dashboard...</p>
  if (!dashboard) return <p className="text-red-500 py-16 text-center">Failed to load dashboard. Make sure you are logged in as an admin and try refreshing.</p>

  function closeModal() { setModal(null) }

  const { counts, fundLedger, fundTotals } = dashboard

  // Review-flag lists derived from all orders
  const allSellerOrders = allOrders.flatMap(o =>
    o.sellerOrders.map(so => ({ ...so, _parentOrder: o }))
  )
  const eligibleToCancel = allSellerOrders.filter(so => so.cancelEligible)
  const eligibleToRelease = allSellerOrders.filter(so => so.releaseEligible)
  const overdueShipments = allSellerOrders.filter(so => so.overdueShipment)
  const reviewCount = eligibleToCancel.length + eligibleToRelease.length

  // Filtered ledger
  const filteredLedger = ledgerTypeFilter
    ? fundLedger.filter(t => t.transactionType === ledgerTypeFilter)
    : fundLedger

  // Filtered orders
  const filteredOrders = orderStatusFilter
    ? allOrders.filter(order => order.sellerOrders.some(so => so.deliveryStatus === orderStatusFilter))
    : allOrders

  // Filtered products
  const filteredProducts = adminProducts.filter(p => {
    const matchSearch = !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase())
    const matchStatus = !productStatusFilter || p.status === productStatusFilter
    return matchSearch && matchStatus
  })

  const navItems = [
    { key: 'overview', icon: '⊞', label: 'Overview' },
    { key: 'sellers', icon: '👤', label: 'Sellers' },
    { key: 'disputes', icon: 'ⓘ', label: 'Disputes' },
    { key: 'review', icon: '⚑', label: 'Needs review' },
    { key: 'orders', icon: '🏠', label: 'Orders' },
    { key: 'products', icon: '📦', label: 'Products' },
  ]

  return (
    <>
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
                  <span className="ml-auto bg-amber-500 text-white text-xs px-1.5 py-0.5 rounded-full">{sellers.filter(s => s.approvalStatus === 'PENDING').length}</span>
                )}
                {item.key === 'review' && reviewCount > 0 && (
                  <span className="ml-auto bg-orange-500 text-white text-xs px-1.5 py-0.5 rounded-full">{reviewCount}</span>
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
      <div className="flex-1 min-w-0">
        {message.text && (
          <div className={`text-sm px-4 py-3 rounded-lg mb-4 ${message.error ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
            {message.text}
          </div>
        )}

        {/* ── Overview ── */}
        {tab === 'overview' && (
          <div>
            <div className="flex justify-between items-start mb-5">
              <div>
                <h1 className="text-xl font-bold text-slate-800">Marketplace overview</h1>
                <p className="text-sm text-slate-400">A high-level view of your marketplace.</p>
              </div>
            </div>

            {/* Count cards */}
            <div className="grid grid-cols-4 gap-4 mb-5">
              {[
                { label: 'Users', value: counts.users, icon: '👤' },
                { label: 'Approved sellers', value: counts.approvedSellers, icon: '🏪' },
                { label: 'Products', value: counts.products, icon: '⊞' },
                { label: 'Orders', value: counts.orders, icon: '🏠' },
              ].map(stat => (
                <div key={stat.label} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
                  <div className="flex justify-between items-start">
                    <p className="text-xs text-slate-400">{stat.label}</p>
                    <span className="text-slate-300">{stat.icon}</span>
                  </div>
                  <p className="text-3xl font-bold text-slate-800 mt-1">{stat.value}</p>
                </div>
              ))}
            </div>

            {/* Fund cards */}
            <div className="grid grid-cols-3 gap-4 mb-5">
              {[
                { label: 'Held (net)', value: fundTotals?.held ?? 0, dot: 'bg-slate-500' },
                { label: 'Released', value: fundTotals?.released ?? 0, dot: 'bg-emerald-500' },
                { label: 'Refunded', value: fundTotals?.refunded ?? 0, dot: 'bg-purple-500' },
              ].map(f => (
                <div key={f.label} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
                  <p className="text-xs text-slate-400 flex items-center gap-1 mb-1">
                    <span className={`w-2 h-2 rounded-full inline-block ${f.dot}`}></span> {f.label}
                  </p>
                  <p className="text-2xl font-bold text-slate-800">${Number(f.value).toFixed(2)}</p>
                </div>
              ))}
            </div>

            {/* Fund Ledger with type filter */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-700">Fund Ledger</h2>
                <select value={ledgerTypeFilter} onChange={e => setLedgerTypeFilter(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1 text-xs bg-white focus:outline-none">
                  <option value="">All types</option>
                  <option value="HOLD">HOLD</option>
                  <option value="RELEASE">RELEASE</option>
                  <option value="REFUND">REFUND</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-left">Amount</th>
                      <th className="px-4 py-3 text-left">Store</th>
                      <th className="px-4 py-3 text-left">By</th>
                      <th className="px-4 py-3 text-left">Note</th>
                      <th className="px-4 py-3 text-left">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLedger.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No transactions.</td></tr>
                    )}
                    {filteredLedger.map(tx => (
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

        {/* ── Sellers ── */}
        {tab === 'sellers' && (
          <div>
            <div className="flex justify-between items-center mb-5">
              <div>
                <h1 className="text-xl font-bold text-slate-800">Sellers</h1>
                <p className="text-sm text-slate-400">Approve applications and manage existing seller accounts.</p>
              </div>
              <span className="text-xs bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-medium">
                {sellers.filter(s => s.approvalStatus === 'PENDING').length} pending review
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
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No sellers yet.</td></tr>
                  )}
                  {sellers.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{s.storeName}</td>
                      <td className="px-4 py-3 text-slate-600">{s.user.name}</td>
                      <td className="px-4 py-3 text-slate-500">{s.user.email}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs">{new Date(s.user.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        {s.approvalStatus === 'PENDING' && <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Pending</span>}
                        {s.approvalStatus === 'APPROVED' && <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">Approved</span>}
                        {s.approvalStatus === 'REJECTED' && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Rejected</span>}
                      </td>
                      <td className="px-4 py-3">
                        {s.approvalStatus === 'PENDING' && (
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
                        )}
                        {s.approvalStatus === 'APPROVED' && (
                          <button onClick={() => openRevokeDialog(s)}
                            className="text-xs border border-red-200 text-red-500 px-3 py-1.5 rounded-lg hover:bg-red-50 font-medium">
                            Revoke approval
                          </button>
                        )}
                        {s.approvalStatus === 'REJECTED' && (
                          <button onClick={() => handleSellerApproval(s.id, 'approve')}
                            className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg hover:bg-slate-900 font-medium">
                            Re-approve
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Disputes ── */}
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
          </div>
        )}

        {/* ── Needs review ── */}
        {tab === 'review' && (
          <div>
            <div className="mb-5">
              <h1 className="text-xl font-bold text-slate-800">Needs review</h1>
              <p className="text-sm text-slate-400">Seller orders that have crossed an eligibility threshold and require a decision.</p>
            </div>

            {/* Eligible to cancel */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-700">Eligible to cancel</h2>
                  <p className="text-xs text-slate-400">PROCESSING orders that have been waiting long enough.</p>
                </div>
                {eligibleToCancel.length > 0 && (
                  <span className="text-xs bg-red-100 text-red-700 px-2.5 py-1 rounded-full font-medium">{eligibleToCancel.length}</span>
                )}
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2 text-left">Order</th>
                    <th className="px-4 py-2 text-left">Store</th>
                    <th className="px-4 py-2 text-left">Customer</th>
                    <th className="px-4 py-2 text-left">Days waiting</th>
                    <th className="px-4 py-2 text-left">Subtotal</th>
                    <th className="px-4 py-2 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {eligibleToCancel.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">None right now.</td></tr>
                  )}
                  {eligibleToCancel.map(so => (
                    <tr key={so.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-medium text-slate-800">#{so._parentOrder.id.slice(-3)}</td>
                      <td className="px-4 py-2 text-slate-700">{so.sellerProfile?.storeName}</td>
                      <td className="px-4 py-2 text-slate-500">{so._parentOrder.customer?.name}</td>
                      <td className="px-4 py-2 text-slate-500">{daysSince(so._parentOrder.createdAt)} days</td>
                      <td className="px-4 py-2 text-slate-700">${Number(so.subtotal).toFixed(2)}</td>
                      <td className="px-4 py-2">
                        <button onClick={() => cancelOrder(so.id)}
                          className="text-xs border border-red-200 text-red-500 px-3 py-1.5 rounded-lg hover:bg-red-50 font-medium">
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Eligible to release */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-4">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-700">Eligible to release</h2>
                  <p className="text-xs text-slate-400">DELIVERED orders with no dispute, past the release window.</p>
                </div>
                {eligibleToRelease.length > 0 && (
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full font-medium">{eligibleToRelease.length}</span>
                )}
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2 text-left">Order</th>
                    <th className="px-4 py-2 text-left">Store</th>
                    <th className="px-4 py-2 text-left">Customer</th>
                    <th className="px-4 py-2 text-left">Days since delivery</th>
                    <th className="px-4 py-2 text-left">Subtotal</th>
                    <th className="px-4 py-2 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {eligibleToRelease.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">None right now.</td></tr>
                  )}
                  {eligibleToRelease.map(so => (
                    <tr key={so.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-medium text-slate-800">#{so._parentOrder.id.slice(-3)}</td>
                      <td className="px-4 py-2 text-slate-700">{so.sellerProfile?.storeName}</td>
                      <td className="px-4 py-2 text-slate-500">{so._parentOrder.customer?.name}</td>
                      <td className="px-4 py-2 text-slate-500">{daysSince(so.deliveredAt)} days</td>
                      <td className="px-4 py-2 text-slate-700">${Number(so.subtotal).toFixed(2)}</td>
                      <td className="px-4 py-2">
                        <button onClick={() => releaseOrder(so.id)}
                          className="text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-lg hover:bg-emerald-700 font-medium">
                          Release
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Overdue shipments */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-700">Overdue shipments</h2>
                  <p className="text-xs text-slate-400">SHIPPED orders that have been in transit a long time.</p>
                </div>
                {overdueShipments.length > 0 && (
                  <span className="text-xs bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full font-medium">{overdueShipments.length}</span>
                )}
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2 text-left">Order</th>
                    <th className="px-4 py-2 text-left">Store</th>
                    <th className="px-4 py-2 text-left">Customer</th>
                    <th className="px-4 py-2 text-left">Days shipped</th>
                    <th className="px-4 py-2 text-left">Subtotal</th>
                    <th className="px-4 py-2 text-left">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {overdueShipments.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">None right now.</td></tr>
                  )}
                  {overdueShipments.map(so => (
                    <tr key={so.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 font-medium text-slate-800">#{so._parentOrder.id.slice(-3)}</td>
                      <td className="px-4 py-2 text-slate-700">{so.sellerProfile?.storeName}</td>
                      <td className="px-4 py-2 text-slate-500">{so._parentOrder.customer?.name}</td>
                      <td className="px-4 py-2 text-amber-700 font-medium">{daysSince(so.shippedAt)} days</td>
                      <td className="px-4 py-2 text-slate-700">${Number(so.subtotal).toFixed(2)}</td>
                      <td className="px-4 py-2 text-xs text-slate-400">Monitor — no action required</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── All Orders ── */}
        {tab === 'orders' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h1 className="text-xl font-bold text-slate-800">All Orders</h1>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-400">Filter by delivery status:</label>
                <select value={orderStatusFilter} onChange={e => setOrderStatusFilter(e.target.value)}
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
                        <th className="px-4 py-2 text-left">Flags</th>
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
                            <div className="flex flex-wrap gap-1">
                              {so.cancelEligible && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-100">Cancel eligible</span>}
                              {so.releaseEligible && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">Release eligible</span>}
                              {so.overdueShipment && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-100">Overdue</span>}
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex flex-col gap-1.5">
                              {so.deliveryStatus === 'PROCESSING' && so.fundStatus === 'HELD' && (
                                <button onClick={() => cancelOrder(so.id)}
                                  className="text-xs border border-red-200 text-red-500 px-3 py-1 rounded-lg hover:bg-red-50 font-medium">
                                  Cancel order
                                </button>
                              )}
                              {so.releaseEligible && so.fundStatus === 'HELD' && (
                                <button onClick={() => releaseOrder(so.id)}
                                  className="text-xs bg-emerald-600 text-white px-3 py-1 rounded-lg hover:bg-emerald-700 font-medium">
                                  Release
                                </button>
                              )}
                            </div>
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

        {/* ── Products ── */}
        {tab === 'products' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h1 className="text-xl font-bold text-slate-800">Products</h1>
                <p className="text-sm text-slate-400">All products including hidden. Toggle visibility to moderate listings.</p>
              </div>
            </div>

            <div className="flex gap-3 mb-4">
              <input
                type="text"
                placeholder="Search by name..."
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
              />
              <select value={productStatusFilter} onChange={e => setProductStatusFilter(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-300">
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="HIDDEN">Hidden</option>
              </select>
            </div>

            <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Product</th>
                    <th className="px-4 py-3 text-left">Store</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Price</th>
                    <th className="px-4 py-3 text-left">Stock</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No products found.</td></tr>
                  )}
                  {filteredProducts.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{p.name}</td>
                      <td className="px-4 py-3 text-slate-600">{p.sellerProfile?.storeName}</td>
                      <td className="px-4 py-3 text-slate-500">{p.category?.name}</td>
                      <td className="px-4 py-3 text-slate-700">${Number(p.price).toFixed(2)}</td>
                      <td className="px-4 py-3 text-slate-500">{p.stock}</td>
                      <td className="px-4 py-3">
                        {p.status === 'HIDDEN'
                          ? <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">Hidden</span>
                          : <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Active</span>
                        }
                      </td>
                      <td className="px-4 py-3">
                        {p.status === 'HIDDEN' ? (
                          <button onClick={() => setVisibility(p.id, 'ACTIVE')}
                            className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded-lg hover:bg-slate-900 font-medium">
                            Unhide
                          </button>
                        ) : (
                          <button onClick={() => setVisibility(p.id, 'HIDDEN')}
                            className="text-xs border border-slate-200 text-slate-500 px-3 py-1.5 rounded-lg hover:bg-slate-50 font-medium">
                            Hide
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>

    {modal && (
      <ConfirmModal
        open={true}
        variant={modal.variant}
        title={modal.title}
        message={modal.message}
        primaryLabel={modal.primaryLabel}
        secondaryLabel={modal.secondaryLabel}
        onPrimary={modal.onPrimary}
        onSecondary={closeModal}
      />
    )}

    {revokeTarget && (
      <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
        <div className="absolute inset-0 bg-black/40" onClick={() => setRevokeTarget(null)} />
        <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
          <h2 className="text-base font-semibold text-slate-800 mb-1">
            Revoke approval for {revokeTarget.seller.storeName}?
          </h2>
          <p className="text-sm text-slate-500 mb-1">
            This seller has <strong>{revokeTarget.totalProducts}</strong> product{revokeTarget.totalProducts !== 1 ? 's' : ''}.
          </p>
          <p className="text-sm text-slate-600 mb-5">Choose what happens to this seller's products.</p>
          <div className="flex flex-col gap-2 mb-5">
            <button onClick={() => revokeSellerWithProducts(revokeTarget.seller, 'HIDE')}
              className="text-sm border border-slate-200 text-slate-700 px-4 py-2.5 rounded-lg hover:bg-slate-50 text-left font-medium">
              Hide all products
            </button>
            <button onClick={() => revokeSellerWithProducts(revokeTarget.seller, 'DELETE_UNORDERED')}
              className="text-sm border border-slate-200 text-slate-700 px-4 py-2.5 rounded-lg hover:bg-slate-50 text-left font-medium">
              Delete products without orders
              <span className="block text-xs text-slate-400 font-normal mt-0.5">products that have orders are hidden instead</span>
            </button>
            <button onClick={() => revokeSellerWithProducts(revokeTarget.seller, 'KEEP')}
              className="text-sm border border-slate-200 text-slate-700 px-4 py-2.5 rounded-lg hover:bg-slate-50 text-left font-medium">
              Leave products visible
            </button>
          </div>
          <div className="flex justify-end">
            <button onClick={() => setRevokeTarget(null)}
              className="text-sm border border-slate-200 text-slate-500 px-4 py-2 rounded-lg hover:bg-slate-50 font-medium">
              Cancel
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
