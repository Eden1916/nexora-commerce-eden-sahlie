import { useEffect, useState } from 'react'
import api from '../../api/axios'

export default function SellerProfilePage() {
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({ storeName: '', description: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState({ text: '', error: false })

  async function fetchProfile() {
    try {
      const r = await api.get('/seller/profile')
      setProfile(r.data.sellerProfile)
      setForm({
        storeName: r.data.sellerProfile.storeName,
        description: r.data.sellerProfile.description || '',
      })
    } catch (err) {
      setMessage({ text: 'Failed to load profile', error: true })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchProfile() }, [])

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    setMessage({ text: '', error: false })
    try {
      const r = await api.patch('/seller/profile', form)
      setProfile(r.data.sellerProfile)
      setMessage({ text: 'Profile updated successfully', error: false })
    } catch (err) {
      setMessage({ text: err.response?.data?.message || 'Failed to update', error: true })
    } finally {
      setSaving(false)
    }
  }

  const statusStyle = {
    APPROVED: 'bg-emerald-100 text-emerald-700',
    PENDING: 'bg-amber-100 text-amber-700',
    REJECTED: 'bg-red-100 text-red-600',
  }

  return (
    <div className="flex gap-5">
      {/* Left sidebar */}
      <aside className="w-44 shrink-0">
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-3">
          <div className="flex items-center gap-2 mb-4 p-2 bg-slate-50 rounded-lg">
            <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">SA</div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Seller workspace</p>
              <p className="text-xs text-slate-400 truncate">{profile?.storeName || '...'}</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 uppercase tracking-wide px-2 mb-2">Management</p>
          <nav className="space-y-1">
            <a href="/seller/products" className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-500 hover:bg-slate-50 text-sm">
              <span>⊞</span> Products
            </a>
            <a href="/seller/orders" className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-500 hover:bg-slate-50 text-sm">
              <span>🏠</span> Orders
            </a>
            <div className="flex items-center gap-2 px-2 py-2 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium">
              <span>👤</span> Store Profile
            </div>
          </nav>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 max-w-2xl">
        <div className="mb-5">
          <h1 className="text-xl font-bold text-slate-800">Store Profile</h1>
          <p className="text-sm text-slate-400">Manage your store information.</p>
        </div>

        {loading ? (
          <p className="text-slate-400">Loading...</p>
        ) : (
          <>
            {/* Status card */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 mb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">Account status</p>
                  <span className={`text-sm px-3 py-1 rounded-full font-medium ${statusStyle[profile?.approvalStatus] || 'bg-slate-100 text-slate-600'}`}>
                    {profile?.approvalStatus}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">Member since</p>
                  <p className="text-sm text-slate-600 font-medium">
                    {profile?.approvedAt ? new Date(profile.approvedAt).toLocaleDateString() : '—'}
                  </p>
                </div>
              </div>
              {profile?.approvalStatus === 'PENDING' && (
                <p className="text-xs text-amber-600 mt-3 bg-amber-50 px-3 py-2 rounded-lg">
                  ⓘ Your account is pending admin approval. You cannot list products until approved.
                </p>
              )}
              {profile?.approvalStatus === 'REJECTED' && (
                <p className="text-xs text-red-600 mt-3 bg-red-50 px-3 py-2 rounded-lg">
                  ✕ Your seller application was not approved. You can't create or manage products with this account.
                </p>
              )}
            </div>

            {/* Edit form */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <h2 className="font-semibold text-slate-700 mb-4">Store information</h2>

              {message.text && (
                <div className={`text-sm px-4 py-3 rounded-lg mb-4 ${message.error ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'}`}>
                  {message.text}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Store name</label>
                  <input
                    type="text"
                    value={form.storeName}
                    onChange={e => setForm({ ...form, storeName: e.target.value })}
                    placeholder="Your store name"
                    className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                    placeholder="Tell customers what your store is about..."
                    className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none"
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-slate-800 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-900 transition disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
