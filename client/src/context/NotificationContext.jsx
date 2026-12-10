import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import api from '../api/axios'
import { useAuth } from './AuthContext'

const NotificationContext = createContext(null)

export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const [cartCount, setCartCount] = useState(0)
  const [sellerProcessing, setSellerProcessing] = useState(0)
  const [adminDisputes, setAdminDisputes] = useState(0)
  const [ordersUnseen, setOrdersUnseen] = useState(0)

  const clearAll = useCallback(() => {
    setCartCount(0)
    setSellerProcessing(0)
    setAdminDisputes(0)
    setOrdersUnseen(0)
    // Remove only this user's last-seen data, never anyone else's
    if (user?.id) {
      try { localStorage.removeItem(`seenOrderStatus:${user.id}`) } catch { /* ignore */ }
    }
  }, [user])

  // CUSTOMER — total quantity of items in the cart
  const refreshCart = useCallback(async () => {
    if (!user || user.role !== 'CUSTOMER') {
      setCartCount(0)
      return
    }
    try {
      const r = await api.get('/cart')
      const items = r.data.cart?.items || []
      setCartCount(items.reduce((sum, i) => sum + i.quantity, 0))
    } catch {
      // ignore — badge just stays stale until next refresh
    }
  }, [user])

  // SELLER — orders still PROCESSING
  const refreshSeller = useCallback(async () => {
    if (!user || user.role !== 'SELLER') {
      setSellerProcessing(0)
      return
    }
    try {
      const r = await api.get('/orders/seller')
      const orders = r.data.sellerOrders || []
      setSellerProcessing(orders.filter(so => so.deliveryStatus === 'PROCESSING').length)
    } catch {
      // ignore
    }
  }, [user])

  // ADMIN — open disputes (server already filters issueReportedAt not null + fundStatus HELD)
  const refreshAdmin = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') {
      setAdminDisputes(0)
      return
    }
    try {
      const r = await api.get('/admin/disputes')
      setAdminDisputes((r.data.disputes || []).length)
    } catch {
      // ignore
    }
  }, [user])

  // CUSTOMER — seller orders whose deliveryStatus differs from the last seen status
  function readSeenStatuses(userId) {
    try {
      return JSON.parse(localStorage.getItem(`seenOrderStatus:${userId}`)) || null
    } catch {
      return null
    }
  }

  function writeSeenStatuses(userId, map) {
    try {
      localStorage.setItem(`seenOrderStatus:${userId}`, JSON.stringify(map))
    } catch {
      // ignore
    }
  }

  const refreshOrdersBadge = useCallback(async () => {
    if (!user || user.role !== 'CUSTOMER') {
      setOrdersUnseen(0)
      return
    }
    try {
      const r = await api.get('/orders/my')
      const allSellerOrders = (r.data.orders || []).flatMap(o => o.sellerOrders || [])
      const seen = readSeenStatuses(user.id)
      if (!seen) {
        // First load with no stored data: store current statuses as seen, no badge
        writeSeenStatuses(user.id, Object.fromEntries(allSellerOrders.map(so => [so.id, so.deliveryStatus])))
        setOrdersUnseen(0)
        return
      }
      setOrdersUnseen(allSellerOrders.filter(so => seen[so.id] !== so.deliveryStatus).length)
    } catch {
      // ignore
    }
  }, [user])

  // Called by the Orders page with its freshly fetched orders — marks all as seen
  const markOrdersSeen = useCallback((orders) => {
    if (!user) return
    const allSellerOrders = (orders || []).flatMap(o => o.sellerOrders || [])
    writeSeenStatuses(user.id, Object.fromEntries(allSellerOrders.map(so => [so.id, so.deliveryStatus])))
    setOrdersUnseen(0)
  }, [user])

  // Load counts on login / page reload / role change
  useEffect(() => { refreshCart() }, [refreshCart])

  // Seller + admin polls every 30s, cleared on unmount / role change
  useEffect(() => {
    if (!user || user.role !== 'SELLER') return
    refreshSeller()
    const t = setInterval(refreshSeller, 30000)
    return () => clearInterval(t)
  }, [user, refreshSeller])

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') return
    refreshAdmin()
    const t = setInterval(refreshAdmin, 30000)
    return () => clearInterval(t)
  }, [user, refreshAdmin])

  // Customer order-status badge polls every 30s, cleared on unmount / role change
  useEffect(() => {
    if (!user || user.role !== 'CUSTOMER') return
    refreshOrdersBadge()
    const t = setInterval(refreshOrdersBadge, 30000)
    return () => clearInterval(t)
  }, [user, refreshOrdersBadge])

  return (
    <NotificationContext.Provider
      value={{ cartCount, sellerProcessing, adminDisputes, ordersUnseen, refreshCart, refreshSeller, refreshAdmin, refreshOrdersBadge, markOrdersSeen, clearAll }}
    >
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}

export function badgeLabel(count) {
  return count > 9 ? '9+' : String(count)
}
