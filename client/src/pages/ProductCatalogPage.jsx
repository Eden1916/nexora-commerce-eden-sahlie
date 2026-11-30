import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'

export default function ProductCatalogPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data.categories))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = {}
    if (search) params.search = search
    if (categoryId) params.categoryId = categoryId
    api.get('/products', { params })
      .then(r => setProducts(r.data.products))
      .finally(() => setLoading(false))
  }, [search, categoryId])

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Product Catalog</h1>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <input
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="border rounded-lg px-4 py-2 text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-indigo-400"
        />
        <select
          value={categoryId}
          onChange={e => setCategoryId(e.target.value)}
          className="border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
        >
          <option value="">All Categories</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Grid */}
      {loading ? (
        <p className="text-gray-400">Loading...</p>
      ) : products.length === 0 ? (
        <p className="text-gray-400">No products found.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map(p => (
            <Link
              key={p.id}
              to={`/products/${p.id}`}
              className="bg-white rounded-xl shadow hover:shadow-md transition overflow-hidden"
            >
              {p.imageUrl ? (
                <img src={p.imageUrl} alt={p.name} className="w-full h-48 object-cover" />
              ) : (
                <div className="w-full h-48 bg-gray-100 flex items-center justify-center text-gray-300 text-4xl">📦</div>
              )}
              <div className="p-4">
                <p className="text-xs text-indigo-500 font-medium mb-1">{p.category?.name}</p>
                <h2 className="font-semibold text-gray-800 text-sm mb-1">{p.name}</h2>
                <p className="text-xs text-gray-400 mb-2">{p.sellerProfile?.storeName}</p>
                <div className="flex items-center justify-between">
                  <span className="text-indigo-700 font-bold">${Number(p.price).toFixed(2)}</span>
                  <span className="text-xs text-gray-400">{p.stock} in stock</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
