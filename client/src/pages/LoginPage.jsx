import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', form)
      login(data.user, data.token)
      if (data.user.role === 'ADMIN') navigate('/admin')
      else if (data.user.role === 'SELLER') navigate('/seller/products')
      else navigate('/products')
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <div className="bg-white rounded-2xl shadow-lg p-8 border border-slate-100">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-slate-800">Welcome back</h1>
          <p className="text-slate-500 text-sm mt-1">Sign in to your Nexora account.</p>
        </div>

        {/* Login / Register tabs */}
        <div className="flex border-b border-slate-200 mb-6">
          <span className="flex-1 text-center pb-2 text-sm font-semibold text-slate-800 border-b-2 border-slate-800">Login</span>
          <Link to="/register" className="flex-1 text-center pb-2 text-sm text-slate-400 hover:text-slate-600">Register</Link>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              className="w-full border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400" required />
          </div>
          <button type="submit" disabled={loading}
            className="w-full bg-slate-800 text-white py-2.5 rounded-lg font-medium hover:bg-slate-900 transition disabled:opacity-50 flex items-center justify-between px-4">
            <span>{loading ? 'Signing in...' : 'Sign in'}</span>
            <span>›</span>
          </button>
        </form>

        <p className="text-sm text-slate-500 mt-6 text-center">
          No account?{' '}
          <Link to="/register" className="text-slate-700 font-medium hover:underline">Create one</Link>
        </p>
      </div>
    </div>
  )
}
