import { useEffect, useState } from 'react'
import api from '../../api/axios'
import ConfirmModal from '../../components/ConfirmModal'

export default function SellerProductsPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [approvalStatus, setApprovalStatus] = useState(null) // null = loading
  const [form, setForm] = useState({ name: '', description: '', price: '0.00', stock: '0', imageUrl: '', categoryId: '' })
  const [editId, setEditId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)

  const approved = approvalStatus === 'APPROVED'

  async function fetchProducts() {
    const r = await api.get('/seller/my-products')
    setProducts(r.data.products)
    setLoading(false)
  }

  useEffect(() => {
    fetchProducts()
    api.get('/categories').then(r => setCategories(r.data.categories))
    api.get('/seller/profile').then(r => setApprovalStatus(r.data.sellerProfile.approvalStatus)).catch(() => {})
  }, [])

  function startEdit(p) {
    setForm({ name: p.name, description: p.description || '', price: p.price, stock: p.stock, imageUrl: p.imageUrl || '', categoryId: p.category.id })
    setEditId(p.id)
  }

  function resetForm() {
    setForm({ name: '', description: '', price: '0.00', stock: '0', imageUrl: '', categoryId: '' })
    setEditId(null)
    setError('')
  }

  async function handleSave() {
    setError('')
    if (!form.name || !form.categoryId || !form.price) {
      setError('Name, category and price are required')
      return
    }
    try {
      if (editId) {
        await api.patch(`/products/${editId}`, form)
      } else {
        await api.post('/products', form)
      }
      resetForm()
      fetchProducts()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed'
      setModal({ variant: 'danger', title: 'Could not save product', message: msg, primaryLabel: 'OK', secondaryLabel: null, onPrimary: closeModal })
    }
  }

  async function toggleStatus(p) {
    try {
      await api.patch(`/products/${p.id}`, { status: p.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE' })
      fetchProducts()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update product'
      setModal({ variant: 'danger', title: 'Could not update product', message: msg, primaryLabel: 'OK', secondaryLabel: null, onPrimary: closeModal })
    }
  }

  function closeModal() { setModal(null) }

  async function doDelete(id) {
    try {
      await api.delete(`/products/${id}`)
      fetchProducts()
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete product'
      if (err.response?.status === 409) {
        setModal({
          variant: 'danger',
          title: 'Cannot delete product',
          message: msg,
          primaryLabel: 'Hide product',
          secondaryLabel: 'Cancel',
          onPrimary: async () => {
            closeModal()
            try {
              await api.patch(`/products/${id}`, { status: 'HIDDEN' })
              fetchProducts()
            } catch (hideErr) {
              setError(hideErr.response?.data?.message || 'Failed to hide product')
            }
          },
        })
      } else {
        setError(msg)
      }
    }
  }

  function deleteProduct(id) {
    setModal({
      variant: 'danger',
      title: 'Delete product',
      message: 'This will permanently remove the product from your store. This cannot be undone.',
      primaryLabel: 'Delete',
      secondaryLabel: 'Cancel',
      onPrimary: () => { closeModal(); doDelete(id) },
    })
  }

  return (
    <div className="flex gap-5">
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
      {/* Left sidebar nav — matches wireframe */}
      <aside className="w-44 shrink-0">
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-3">
          <div className="flex items-center gap-2 mb-4 p-2 bg-slate-50 rounded-lg">
            <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center text-xs font-bold text-slate-600">SA</div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Seller workspace</p>
              <p className="text-xs text-slate-400">Your store</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 uppercase tracking-wide px-2 mb-2">Management</p>
          <nav className="space-y-1">
            <div className="flex items-center gap-2 px-2 py-2 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium">
              <span>⊞</span> Products
            </div>
            <a href="/seller/orders" className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-500 hover:bg-slate-50 text-sm">
              <span>🏠</span> Orders
            </a>
            <div className="flex items-center gap-2 px-2 py-2 rounded-lg text-slate-500 hover:bg-slate-50 text-sm cursor-pointer"
              onClick={() => window.location.href='/seller/profile'}>
              <span>👤</span> Store Profile
            </div>
          </nav>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1">
        <div className="flex justify-between items-center mb-5">
          <div>
            <h1 className="text-xl font-bold text-slate-800">My Products</h1>
            <p className="text-sm text-slate-400">Manage your listings, pricing, and inventory.</p>
          </div>
          <button
            onClick={() => { resetForm(); document.getElementById('add-form').scrollIntoView({ behavior: 'smooth' }) }}
            disabled={!approved}
            className="text-sm bg-slate-800 text-white px-4 py-2 rounded-lg hover:bg-slate-900 font-medium disabled:opacity-40 disabled:cursor-not-allowed">
            + Add Product
          </button>
        </div>

        {approvalStatus !== null && !approved && (
          <div className="bg-amber-50 border border-amber-100 text-amber-700 text-sm px-4 py-3 rounded-lg mb-5">
            ⚠️ Your seller account is not approved, so you can't create, edit, show, hide or delete products.
          </div>
        )}

        {/* Products table */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden mb-5">
          {loading ? (
            <p className="text-slate-400 p-6">Loading...</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Image</th>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Price</th>
                  <th className="px-4 py-3 text-left">Stock</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No products yet.</td></tr>
                )}
                {products.map(p => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt={p.name} className="w-10 h-10 object-cover rounded-lg" />
                      ) : (
                        <div className="w-10 h-10 bg-slate-100 rounded-lg flex items-center justify-center text-slate-300">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.name}</td>
                    <td className="px-4 py-3 text-slate-500">{p.category?.name}</td>
                    <td className="px-4 py-3 text-slate-700">${Number(p.price).toFixed(2)}</td>
                    <td className="px-4 py-3 text-slate-700">{p.stock}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${p.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {p.status === 'ACTIVE' ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-3 text-xs text-slate-500">
                        <button onClick={() => startEdit(p)} disabled={!approved}
                          className="font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:text-slate-800">Edit</button>
                        <button onClick={() => toggleStatus(p)} disabled={!approved}
                          className="font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:text-slate-800">
                          {p.status === 'ACTIVE' ? 'Hide' : 'Show'}
                        </button>
                        <button onClick={() => deleteProduct(p.id)} disabled={!approved}
                          className="font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:text-red-500">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Add/Edit product form */}
        <div id="add-form" className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold text-slate-700">{editId ? 'Edit product' : 'Add a product'}</h2>
            <p className="text-xs text-slate-400">Fill in the details below to {editId ? 'update this' : 'create a'} listing.</p>
          </div>

          {error && <p className="text-red-500 text-sm mb-3">{error}</p>}

          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Name</label>
              <input placeholder="Product name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Category</label>
              <select value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300">
                <option value="">Select category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-slate-500 block mb-1">Price ($)</label>
                <input type="number" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Stock</label>
                <input type="number" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-xs text-slate-500 block mb-1">Description</label>
              <textarea rows={3} placeholder="Describe your product..." value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 resize-none" />
            </div>
            <div>
              <label className="text-xs text-slate-500 block mb-1">Image URL</label>
              <input placeholder="https://..." value={form.imageUrl} onChange={e => setForm({ ...form, imageUrl: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 mb-2" />
              {form.imageUrl && (
                <img src={form.imageUrl} alt="preview" className="w-full h-24 object-cover rounded-lg" />
              )}
              {!form.imageUrl && (
                <div className="w-full h-24 border-2 border-dashed border-slate-200 rounded-lg flex items-center justify-center text-slate-300 text-sm">
                  + Choose image
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-between items-center border-t border-slate-100 pt-4">
            <p className="text-xs text-slate-400">Changes are saved to this demo session only.</p>
            <div className="flex gap-2">
              {editId && <button onClick={resetForm} className="text-sm text-slate-500 px-4 py-2 hover:underline">Cancel</button>}
              <button onClick={handleSave} disabled={!approved}
                className="text-sm bg-slate-800 text-white px-6 py-2 rounded-lg hover:bg-slate-900 font-medium disabled:opacity-40 disabled:cursor-not-allowed">
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
