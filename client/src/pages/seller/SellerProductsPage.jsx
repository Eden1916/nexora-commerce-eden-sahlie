import { useEffect, useState } from 'react'
import api from '../../api/axios'

export default function SellerProductsPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ name: '', description: '', price: '', stock: '', imageUrl: '', categoryId: '' })
  const [editId, setEditId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  async function fetchProducts() {
    const r = await api.get('/products')
    setProducts(r.data.products)
    setLoading(false)
  }

  useEffect(() => {
    fetchProducts()
    api.get('/categories').then(r => setCategories(r.data.categories))
  }, [])

  function startEdit(p) {
    setForm({ name: p.name, description: p.description || '', price: p.price, stock: p.stock, imageUrl: p.imageUrl || '', categoryId: p.category.id })
    setEditId(p.id)
    setShowForm(true)
  }

  function resetForm() {
    setForm({ name: '', description: '', price: '', stock: '', imageUrl: '', categoryId: '' })
    setEditId(null)
    setShowForm(false)
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    try {
      if (editId) {
        await api.patch(`/products/${editId}`, form)
      } else {
        await api.post('/products', form)
      }
      resetForm()
      fetchProducts()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed')
    }
  }

  async function toggleStatus(p) {
    await api.patch(`/products/${p.id}`, { status: p.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE' })
    fetchProducts()
  }

  async function deleteProduct(id) {
    if (!confirm('Delete this product?')) return
    await api.delete(`/products/${id}`)
    fetchProducts()
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">My Products</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
        >
          {showForm ? 'Cancel' : '+ New Product'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow p-5 mb-6 space-y-3">
          <h2 className="font-semibold text-gray-700">{editId ? 'Edit Product' : 'New Product'}</h2>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm" required />
            <select value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm" required>
              <option value="">Select category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input type="number" placeholder="Price" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm" required />
            <input type="number" placeholder="Stock" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm" />
            <input placeholder="Image URL (optional)" value={form.imageUrl} onChange={e => setForm({ ...form, imageUrl: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" />
            <textarea placeholder="Description (optional)" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm sm:col-span-2" rows={2} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700">
              {editId ? 'Update' : 'Create'}
            </button>
            <button type="button" onClick={resetForm} className="text-sm text-gray-500 hover:underline">Cancel</button>
          </div>
        </form>
      )}

      {loading ? <p className="text-gray-400">Loading...</p> : (
        <div className="space-y-3">
          {products.length === 0 && <p className="text-gray-400">No products yet.</p>}
          {products.map(p => (
            <div key={p.id} className="bg-white rounded-xl shadow p-4 flex items-center gap-4">
              {p.imageUrl ? (
                <img src={p.imageUrl} alt={p.name} className="w-14 h-14 object-cover rounded-lg" />
              ) : (
                <div className="w-14 h-14 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300">📦</div>
              )}
              <div className="flex-1">
                <p className="font-medium text-gray-800 text-sm">{p.name}</p>
                <p className="text-xs text-gray-400">{p.category?.name} · Stock: {p.stock} · ${Number(p.price).toFixed(2)}</p>
              </div>
              <div className="flex gap-2 text-xs">
                <button onClick={() => toggleStatus(p)}
                  className={`px-3 py-1 rounded-lg font-medium ${p.status === 'ACTIVE' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                  {p.status === 'ACTIVE' ? 'Hide' : 'Activate'}
                </button>
                <button onClick={() => startEdit(p)} className="px-3 py-1 rounded-lg bg-indigo-100 text-indigo-700 font-medium">Edit</button>
                <button onClick={() => deleteProduct(p.id)} className="px-3 py-1 rounded-lg bg-red-100 text-red-600 font-medium">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
