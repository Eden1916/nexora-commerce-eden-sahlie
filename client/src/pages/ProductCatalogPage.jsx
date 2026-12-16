import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'

const PAGE_SIZE = 6

export default function ProductCatalogPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 })

  const [search, setSearch] = useState(() => searchParams.get('search') || '')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [priceMin, setPriceMin] = useState(0)
  const [priceMax, setPriceMax] = useState(9999)
  const [maxPossible, setMaxPossible] = useState(500)
  const [sortBy, setSortBy] = useState('newest')
  const [activeTab, setActiveTab] = useState('all')
  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [addingId, setAddingId] = useState(null)
  const [flashMsg, setFlashMsg] = useState('')
  const [flashError, setFlashError] = useState(false)
  const { refreshCart } = useNotifications()

  function showFlash(text, error = false) {
    setFlashMsg(text)
    setFlashError(error)
    setTimeout(() => { setFlashMsg(''); setFlashError(false) }, 2000)
  }

  // Sync search state when navbar navigates to /products?search=...
  useEffect(() => {
    const q = searchParams.get('search') || ''
    setSearch(q)
  }, [searchParams])

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1) }, [search, selectedCategory])

  useEffect(() => {
    api.get('/categories').then(r => setCategories(r.data.categories))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = { page, limit: PAGE_SIZE }
    if (search) params.search = search
    if (selectedCategory) params.categoryId = selectedCategory

    api.get('/products', { params })
      .then(r => {
        setProducts(r.data.products)
        setPagination(r.data.pagination)
        const max = Math.ceil(Math.max(...r.data.products.map(p => Number(p.price)), 0))
        const rounded = Math.max(max, 50)
        setMaxPossible(rounded)
        if (page === 1) {
          setPriceMin(0)
          setPriceMax(rounded)
        }
      })
      .finally(() => setLoading(false))
  }, [search, selectedCategory, page])

  // Client-side price filter + sort applied to current page results
  const filtered = products.filter(p => {
    const price = Number(p.price)
    return price >= priceMin && price <= priceMax
  })

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'price_asc') return Number(a.price) - Number(b.price)
    if (sortBy === 'price_desc') return Number(b.price) - Number(a.price)
    if (sortBy === 'name') return a.name.localeCompare(b.name)
    return 0
  })

  async function addToCart(e, productId) {
    e.preventDefault()
    if (!user) { navigate('/login'); return }
    setAddingId(productId)
    try {
      await api.post('/cart/items', { productId, quantity: 1 })
      await refreshCart()
      showFlash('Added to cart!')
    } catch (err) {
      showFlash(err.response?.data?.message || 'Failed to add to cart', true)
    } finally {
      setAddingId(null)
    }
  }

  const categoryCounts = categories.reduce((acc, c) => {
    acc[c.id] = products.filter(p => p.category?.id === c.id).length
    return acc
  }, {})

  return (
    <div className="flex gap-0 h-full">
      {/* Left sidebar */}
      <aside className="w-48 shrink-0 border-r border-slate-100 p-4 bg-white min-h-screen">
        <div className="flex justify-between items-center mb-3">
          <span className="font-semibold text-slate-700 text-sm">Filters</span>
          {(selectedCategory || priceMin > 0 || priceMax < maxPossible) && (
            <button onClick={() => { setSelectedCategory(''); setPriceMin(0); setPriceMax(maxPossible) }}
              className="text-xs text-slate-400 hover:text-slate-600">Reset</button>
          )}
        </div>

        <p className="text-xs text-slate-500 font-medium mb-2 uppercase tracking-wide">Category</p>
        <div className="space-y-1.5 mb-5">
          <label className="flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-2">
              <input type="radio" name="category" value="" checked={selectedCategory === ''}
                onChange={() => setSelectedCategory('')} className="accent-slate-700" />
              <span className="text-sm text-slate-700">All</span>
            </div>
            <span className="text-xs text-slate-400">{pagination.total}</span>
          </label>
          {categories.map(c => (
            <label key={c.id} className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2">
                <input type="radio" name="category" value={c.id} checked={selectedCategory === c.id}
                  onChange={() => setSelectedCategory(c.id)} className="accent-slate-700" />
                <span className="text-sm text-slate-700">{c.name}</span>
              </div>
              <span className="text-xs text-slate-400">{categoryCounts[c.id] || 0}</span>
            </label>
          ))}
        </div>

        {/* Price range */}
        <div className="border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500 font-medium mb-3 uppercase tracking-wide">Price range</p>
          <input type="range" min={0} max={maxPossible} value={priceMax}
            onChange={e => setPriceMax(Number(e.target.value))}
            className="w-full accent-slate-700 mb-2" />
          <div className="flex items-center gap-2">
            <input type="number" value={priceMin} min={0} max={priceMax}
              onChange={e => setPriceMin(Number(e.target.value))}
              className="w-16 border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none" />
            <span className="text-slate-300 text-xs">—</span>
            <input type="number" value={priceMax} min={priceMin} max={maxPossible}
              onChange={e => setPriceMax(Number(e.target.value))}
              className="w-16 border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none" />
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Discover products</h1>
            <p className="text-slate-500 text-sm">Find something for your everyday.</p>
          </div>
          <span className="text-sm text-slate-400 mt-1">{pagination.total} products</span>
        </div>

        {/* Search + sort */}
        <div className="flex items-center gap-3 mb-2">
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">🔍</span>
            <input type="text" placeholder="Search products..." value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Sort by</span>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none">
              <option value="newest">Featured</option>
              <option value="price_asc">Price: Low → High</option>
              <option value="price_desc">Price: High → Low</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        </div>

        {/* Tab row */}
        <div className="flex gap-1 mb-5 border-b border-slate-100 pb-2">
          {[{ key: 'all', label: 'All products' }, { key: 'browse', label: 'Browse all' }].map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-sm transition ${activeTab === t.key ? 'bg-slate-100 text-slate-800 font-medium' : 'text-slate-400 hover:text-slate-600'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {flashMsg && (
          <div className={`text-sm px-4 py-2 rounded-lg mb-4 ${flashError ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>{flashMsg}</div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="text-center py-16 text-slate-400">Loading...</div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-16 text-slate-400">No products found.</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {sorted.map(p => (
                <Link key={p.id} to={`/products/${p.id}`}
                  className="bg-white rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition overflow-hidden group">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} className="w-full h-40 object-cover group-hover:scale-105 transition duration-300" />
                  ) : (
                    <div className="w-full h-40 bg-slate-50 flex items-center justify-center">
                      <svg className="w-16 h-16 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <div className="p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-xs text-slate-400 uppercase tracking-wide">{p.category?.name}</p>
                      {p.stock === 0 && (
                        <span className="text-[10px] font-semibold bg-red-50 text-red-600 border border-red-100 px-1.5 py-0.5 rounded-full">Out of stock</span>
                      )}
                    </div>
                    <p className="font-semibold text-slate-800 text-sm mb-0.5">{p.name}</p>
                    <p className="text-xs text-slate-400 mb-2">Sold by {p.sellerProfile?.storeName}</p>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">${Number(p.price).toFixed(2)}</span>
                      {user?.role === 'CUSTOMER' && (
                        <button onClick={e => addToCart(e, p.id)}
                          disabled={addingId === p.id || p.stock === 0}
                          className="text-xs bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-200 font-medium transition disabled:opacity-50 disabled:cursor-not-allowed">
                          {p.stock === 0 ? 'Out of stock' : addingId === p.id ? '...' : '+ Add to Cart'}
                        </button>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Pagination controls */}
            <div className="flex items-center justify-between mt-6">
              <p className="text-xs text-slate-400">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, pagination.total)} of {pagination.total} products
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40">
                  ← Previous
                </button>
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map(n => (
                  <button key={n} onClick={() => setPage(n)}
                    className={`w-8 h-8 text-sm rounded-lg border ${n === page ? 'bg-slate-800 text-white border-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}>
                    {n}
                  </button>
                ))}
                <button
                  onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                  disabled={page === pagination.totalPages}
                  className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40">
                  Next →
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
