import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'

export default function RegisterPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', registerAs: 'customer', storeName: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      // Register as customer first
      const { data } = await api.post('/auth/register', {
        name: form.name,
        email: form.email,
        password: form.password,
      })
      login(data.user, data.token)

      // If registering as seller, also apply
      if (form.registerAs === 'seller') {
        if (!form.storeName.trim()) {
          setError('Store name is required for seller registration')
          setLoading(false)
          return
        }
        await api.post('/seller/apply', { storeName: form.storeName })
        navigate('/seller/products')
      } else {
        navigate('/products')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <div className="bg-white rounded-2xl shadow-lg p-8 border border-slate-100">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-slate-800">Create your account</h1>
          <p className="text-slate-500 text-sm mt-1">Join the Nexora Commerce marketplace.</p>
        </div>

        {/* Login / Register tabs */}
        <div className="flex border-b border-slate-200 mb-6">
          <Link to="/login" className="flex-1 text-center pb-2 text-sm text-slate-400 hover:text-slate-600">Login</Link>
          <span className="flex-1 text-center pb-2 text-sm font-semibold text-slate-800 border-b-2 border-slate-800">Register</span>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full name</label>
            <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="Enter your full name"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="Enter your password"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Register as</label>
            <select value={form.registerAs} onChange={e => setForm({ ...form, registerAs: e.target.value })}
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400">
              <option value="customer">Customer</option>
              <option value="seller">Seller</option>
            </select>
          </div>

          {form.registerAs === 'seller' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Store name</label>
              <input type="text" value={form.storeName} onChange={e => setForm({ ...form, storeName: e.target.value })}
                placeholder="Enter your store name"
                className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" />
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                <span>ⓘ</span> Seller accounts need admin approval
              </p>
            </div>
          )}

          <button type="submit" disabled={loading}
            className="w-full bg-slate-800 text-white py-2.5 rounded-lg font-medium hover:bg-slate-900 transition disabled:opacity-50 flex items-center justify-between px-4">
            <span>{loading ? 'Creating account...' : 'Submit'}</span>
            <span>›</span>
          </button>
        </form>

        <p className="text-xs text-slate-400 mt-4 text-center">
          By continuing, you agree to our Terms &amp; Privacy Policy.
        </p>
        <p className="text-sm text-center text-slate-400 mt-2">A marketplace for everyone. A place for your business.</p>
      </div>
    </div>
  )
}
