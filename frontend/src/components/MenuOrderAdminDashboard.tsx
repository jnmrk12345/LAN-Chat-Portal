import React, { useEffect, useState, useRef, useCallback } from 'react';
import api, { adminAPI, ordersAPI } from '../services/api';
import { Order } from '../types';
import {
  ShoppingCart, ChevronDown, ChevronUp, X, Coffee, Upload, ImageIcon,
  CheckCircle, XCircle, Edit3, Store, Tag, DollarSign, FileImage,
  ArrowLeft, Package, ChefHat, Truck, RefreshCw,
} from 'lucide-react';
import { Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const MenuOrderAdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeSubTab, setActiveSubTab] = useState<'orders' | 'menu'>('orders');

  // ── Orders State ───────────────────────────────────────────────
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [expandedOrderDetails, setExpandedOrderDetails] = useState<Order | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string>('');
  const [ordersFilter, setOrdersFilter] = useState<string>('all');

  // ── Menu State ─────────────────────────────────────────────────
  const [menuShops, setMenuShops] = useState<any[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [activeMenuShopId, setActiveMenuShopId] = useState<number | null>(null);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingPrice, setEditingPrice] = useState('');
  const [editingDescription, setEditingDescription] = useState('');
  const [editingEmoji, setEditingEmoji] = useState('');
  const [editingAvailable, setEditingAvailable] = useState(true);
  const [editingAllowSize, setEditingAllowSize] = useState(true);
  const [editingAllowSugar, setEditingAllowSugar] = useState(true);
  const [editingAllowIce, setEditingAllowIce] = useState(true);
  const [editingAllowAddons, setEditingAllowAddons] = useState(true);
  const [itemUploadFile, setItemUploadFile] = useState<File | null>(null);
  const [itemImageDragging, setItemImageDragging] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [saveItemSuccess, setSaveItemSuccess] = useState(false);
  const [addons, setAddons] = useState<any[]>([]);
  const [sizes, setSizes] = useState<any[]>([]);
  const [sugarLevels, setSugarLevels] = useState<any[]>([]);
  const [iceLevels, setIceLevels] = useState<any[]>([]);
  const [shopUploadingId, setShopUploadingId] = useState<number | null>(null);
  const [shopImageDraggingId, setShopImageDraggingId] = useState<number | null>(null);
  const itemFileInputRef = useRef<HTMLInputElement>(null);
  const shopFileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  // Shop & Category editing
  const [editingShop, setEditingShop] = useState<any | null>(null);
  const [shopName, setShopName] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [shopLogoEmoji, setShopLogoEmoji] = useState('☕');
  const [shopBrandColor, setShopBrandColor] = useState('#FF6B35');
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categorySortOrder, setCategorySortOrder] = useState<number>(0);
  // Customization modals
  const [editingSize, setEditingSize] = useState<any | null>(null);
  const [sizeName, setSizeName] = useState('');
  const [sizePrice, setSizePrice] = useState('');
  const [editingAddon, setEditingAddon] = useState<any | null>(null);
  const [addonName, setAddonName] = useState('');
  const [addonPrice, setAddonPrice] = useState('');
  const [addonEmoji, setAddonEmoji] = useState('🫧');
  const [editingSugar, setEditingSugar] = useState<any | null>(null);
  const [sugarName, setSugarName] = useState('');
  const [editingIce, setEditingIce] = useState<any | null>(null);
  const [iceName, setIceName] = useState('');

  // ── Fetch orders ───────────────────────────────────────────────
  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const res = await ordersAPI.getOrders();
      setOrdersList(res.data);
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  // ── Fetch menu data ────────────────────────────────────────────
  const fetchMenuData = useCallback(async () => {
    setMenuLoading(true);
    try {
      const res = await api.get('/admin/menu');
      const shops = res.data.shops || [];
      setMenuShops(shops);
      if (shops.length > 0 && activeMenuShopId === null) {
        setActiveMenuShopId(shops[0].id);
      }
    } catch (err) {
      console.error('Failed to load admin menu:', err);
    } finally {
      setMenuLoading(false);
    }
  }, [activeMenuShopId]);

  const fetchCustomizations = useCallback(async () => {
    try {
      const [addonsRes, sizesRes, sugarRes, iceRes] = await Promise.all([
        ordersAPI.getAddons(),
        ordersAPI.getSizes(),
        ordersAPI.getSugarLevels(),
        ordersAPI.getIceLevels(),
      ]);
      setAddons(addonsRes.data || []);
      setSizes((sizesRes.data || []).map((s: any) => ({
        id: s.id,
        name: s.name,
        priceAdjustment: s.priceAdjustment ?? s.adjustment ?? 0,
      })));
      setSugarLevels(sugarRes.data || []);
      setIceLevels(iceRes.data || []);
    } catch (err) {
      console.error('Failed to load customizations:', err);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    if (activeSubTab === 'menu') {
      fetchMenuData();
      fetchCustomizations();
    }
  }, [activeSubTab, fetchMenuData, fetchCustomizations]);

  // ── Order handlers ─────────────────────────────────────────────
  const handleToggleExpandOrder = async (orderId: number) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      setExpandedOrderDetails(null);
      setStatusNote('');
      return;
    }
    setExpandedOrderId(orderId);
    setExpandedOrderDetails(null);
    setStatusNote('');
    setDetailsLoading(true);
    try {
      const res = await ordersAPI.getOrder(orderId);
      setExpandedOrderDetails(res.data);
      setStatusNote(res.data.adminNote || '');
    } catch (err) {
      console.error('Error fetching order details:', err);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    setActionLoading(`order-status-${orderId}`);
    try {
      await ordersAPI.updateStatus(orderId, status, statusNote);
      setOrdersList((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: status as any, adminNote: statusNote } : o))
      );
      if (expandedOrderId === orderId && expandedOrderDetails) {
        setExpandedOrderDetails((prev) => (prev ? { ...prev, status: status as any, adminNote: statusNote } : null));
      }
    } catch (err) {
      console.error('Error updating order status:', err);
      alert('Failed to update status.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSendOrderNote = async (orderId: number) => {
    if (!statusNote.trim()) return;
    setActionLoading(`order-note-${orderId}`);
    try {
      await ordersAPI.updateNote(orderId, statusNote);
      setOrdersList((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, adminNote: statusNote } : o))
      );
      if (expandedOrderId === orderId && expandedOrderDetails) {
        setExpandedOrderDetails((prev) => (prev ? { ...prev, adminNote: statusNote } : null));
      }
      alert('Note sent to customer.');
    } catch (err) {
      console.error('Error sending order note:', err);
      alert('Failed to send note.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelOrder = async (orderId: number) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setActionLoading(`order-cancel-${orderId}`);
    try {
      await ordersAPI.cancelOrder(orderId);
      setOrdersList((prev) => prev.filter((o) => o.id !== orderId));
      if (expandedOrderId === orderId) {
        setExpandedOrderId(null);
        setExpandedOrderDetails(null);
      }
    } catch (err) {
      console.error('Error cancelling order:', err);
      alert('Failed to cancel order.');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Menu Item handlers ─────────────────────────────────────────
  const toImageUrl = (key: string | null | undefined) => {
    if (!key) return null;
    if (key.startsWith('http')) return key;
    return key.startsWith('/') ? key : `/${key}`;
  };

  const openItemEditor = (item: any) => {
    setEditingItem(item);
    setEditingName(item.name);
    setEditingPrice(item.price.toString());
    setEditingDescription(item.description || '');
    setEditingEmoji(item.emoji || '🧋');
    setEditingAvailable(item.isAvailable);
    setEditingAllowSize(item.allowSize !== false);
    setEditingAllowSugar(item.allowSugar !== false);
    setEditingAllowIce(item.allowIce !== false);
    setEditingAllowAddons(item.allowAddons !== false);
    setItemUploadFile(null);
    setSaveItemSuccess(false);
  };

  const handleSaveItem = async () => {
    if (!editingItem) return;
    setSavingItem(true);
    setSaveItemSuccess(false);
    try {
      let itemId = editingItem.id;
      if (itemId) {
        await api.patch(`/admin/menu/items/${itemId}`, {
          name: editingName, price: parseFloat(editingPrice), description: editingDescription,
          emoji: editingEmoji, isAvailable: editingAvailable, allowSize: editingAllowSize,
          allowSugar: editingAllowSugar, allowIce: editingAllowIce, allowAddons: editingAllowAddons,
        });
      } else {
        const res = await api.post('/admin/menu/items', {
          categoryId: editingItem.categoryId, name: editingName, price: parseFloat(editingPrice),
          description: editingDescription, emoji: editingEmoji, isAvailable: editingAvailable,
          allowSize: editingAllowSize, allowSugar: editingAllowSugar, allowIce: editingAllowIce,
          allowAddons: editingAllowAddons,
        });
        itemId = res.data.id;
      }
      if (itemUploadFile && itemId) {
        const fd = new FormData();
        fd.append('file', itemUploadFile);
        await api.post(`/admin/menu/items/${itemId}/image`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      await fetchMenuData();
      setSaveItemSuccess(true);
      setTimeout(() => { setEditingItem(null); setSaveItemSuccess(false); }, 800);
    } catch (err) {
      console.error('Error saving item:', err);
      alert('Failed to save changes.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async () => {
    if (!editingItem || !editingItem.id) return;
    if (!window.confirm(`Are you sure you want to delete "${editingItem.name}"?`)) return;
    setSavingItem(true);
    try {
      await api.delete(`/admin/menu/items/${editingItem.id}`);
      await fetchMenuData();
      setEditingItem(null);
    } catch (err) {
      console.error('Error deleting item:', err);
      alert('Failed to delete menu item.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleShopImageUpload = async (shopId: number, file: File) => {
    setShopUploadingId(shopId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/admin/menu/shops/${shopId}/image`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      await fetchMenuData();
    } catch (err) {
      console.error('Error uploading shop image:', err);
      alert('Failed to upload shop image.');
    } finally {
      setShopUploadingId(null);
      setShopImageDraggingId(null);
    }
  };

  // ── Customizations CRUD ────────────────────────────────────────
  const handleSaveSize = async () => {
    try {
      if (editingSize.id) {
        await adminAPI.updateSize(editingSize.id, { name: sizeName, priceAdjustment: parseFloat(sizePrice) });
      } else {
        await adminAPI.createSize({ name: sizeName, priceAdjustment: parseFloat(sizePrice) });
      }
      setEditingSize(null);
      fetchCustomizations();
    } catch (err) { alert('Failed to save size.'); }
  };
  const handleDeleteSize = async (id: number) => {
    if (!window.confirm('Delete this size?')) return;
    try { await adminAPI.deleteSize(id); fetchCustomizations(); } catch { alert('Failed to delete size.'); }
  };
  const handleSaveAddon = async () => {
    try {
      if (editingAddon.id) {
        await adminAPI.updateAddon(editingAddon.id, { name: addonName, price: parseFloat(addonPrice), emoji: addonEmoji });
      } else {
        await adminAPI.createAddon({ name: addonName, price: parseFloat(addonPrice), emoji: addonEmoji });
      }
      setEditingAddon(null);
      fetchCustomizations();
    } catch { alert('Failed to save addon.'); }
  };
  const handleDeleteAddon = async (id: number) => {
    if (!window.confirm('Delete this addon?')) return;
    try { await adminAPI.deleteAddon(id); fetchCustomizations(); } catch { alert('Failed to delete addon.'); }
  };
  const handleSaveSugar = async () => {
    try {
      if (editingSugar.id) { await adminAPI.updateSugarLevel(editingSugar.id, { name: sugarName }); }
      else { await adminAPI.createSugarLevel({ name: sugarName }); }
      setEditingSugar(null); fetchCustomizations();
    } catch { alert('Failed to save sugar level.'); }
  };
  const handleDeleteSugar = async (id: number) => {
    if (!window.confirm('Delete this sugar level?')) return;
    try { await adminAPI.deleteSugarLevel(id); fetchCustomizations(); } catch { alert('Failed to delete.'); }
  };
  const handleSaveIce = async () => {
    try {
      if (editingIce.id) { await adminAPI.updateIceLevel(editingIce.id, { name: iceName }); }
      else { await adminAPI.createIceLevel({ name: iceName }); }
      setEditingIce(null); fetchCustomizations();
    } catch { alert('Failed to save ice level.'); }
  };
  const handleDeleteIce = async (id: number) => {
    if (!window.confirm('Delete this ice level?')) return;
    try { await adminAPI.deleteIceLevel(id); fetchCustomizations(); } catch { alert('Failed to delete.'); }
  };
  const handleSaveShop = async () => {
    try {
      if (editingShop.id) {
        await adminAPI.updateShop(editingShop.id, { name: shopName, logoEmoji: shopLogoEmoji, brandColor: shopBrandColor });
      } else {
        const res = await adminAPI.createShop({ name: shopName, slug: shopSlug, logoEmoji: shopLogoEmoji, brandColor: shopBrandColor });
        setActiveMenuShopId(res.data.id);
      }
      setEditingShop(null); fetchMenuData();
    } catch { alert('Failed to save shop.'); }
  };
  const handleDeleteShop = async (id: number) => {
    if (!window.confirm('Delete this shop and all its categories and items?')) return;
    try { await adminAPI.deleteShop(id); setActiveMenuShopId(null); fetchMenuData(); } catch { alert('Failed to delete shop.'); }
  };
  const handleSaveCategory = async () => {
    try {
      if (editingCategory.id) {
        await adminAPI.updateCategory(editingCategory.id, { name: categoryName, sortOrder: categorySortOrder });
      } else {
        await adminAPI.createCategory({ shopId: editingCategory.shopId, name: categoryName, sortOrder: categorySortOrder });
      }
      setEditingCategory(null); fetchMenuData();
    } catch { alert('Failed to save category.'); }
  };
  const handleDeleteCategory = async (id: number) => {
    if (!window.confirm('Delete this category and all its items?')) return;
    try { await adminAPI.deleteCategory(id); fetchMenuData(); } catch { alert('Failed to delete category.'); }
  };

  // ── Filtered orders ────────────────────────────────────────────
  const filteredOrders = ordersFilter === 'all'
    ? ordersList
    : ordersList.filter(o => o.status === ordersFilter);

  const statusCounts = {
    pending: ordersList.filter(o => o.status === 'pending').length,
    preparing: ordersList.filter(o => o.status === 'preparing').length,
    ready: ordersList.filter(o => o.status === 'ready').length,
    delivered: ordersList.filter(o => o.status === 'delivered').length,
    cancelled: ordersList.filter(o => o.status === 'cancelled').length,
  };

  const statusConfig: Record<string, { cls: string; label: string; filterCls: string }> = {
    pending:   { cls: 'bg-amber-500/10 border-amber-500/20 text-amber-400',       label: '🕐 Pending',      filterCls: 'amber' },
    preparing: { cls: 'bg-blue-500/10 border-blue-500/20 text-blue-400',          label: '👨‍🍳 Preparing',   filterCls: 'blue' },
    ready:     { cls: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400', label: '✅ Ready',         filterCls: 'emerald' },
    delivered: { cls: 'bg-gray-500/10 border-gray-500/20 text-gray-400',          label: '📦 Delivered',    filterCls: 'gray' },
    cancelled: { cls: 'bg-red-500/10 border-red-500/20 text-red-400',             label: '❌ Cancelled',    filterCls: 'red' },
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 custom-scrollbar bg-darkBg text-white select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin')}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl transition-all text-gray-400 hover:text-white"
          >
            <ArrowLeft size={15} />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
              <ShoppingCart className="text-accentTeal" size={24} />
              Menu & Order Administration
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Manage menu shops, categories, items, and monitor customer orders</p>
          </div>
        </div>
        {activeSubTab === 'orders' && (
          <button
            onClick={fetchOrders}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl transition-all text-gray-400 hover:text-white"
            title="Refresh orders"
          >
            <RefreshCw size={15} className={ordersLoading ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      {/* Sub-tab Navigation */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        <div className="flex border-b border-white/10 bg-white/5">
          <button
            onClick={() => setActiveSubTab('orders')}
            className={`px-6 py-4 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'orders'
                ? 'border-accentTeal text-accentTeal bg-accentTeal/5'
                : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <ShoppingCart size={15} />
            Order Management
            {statusCounts.pending > 0 && (
              <span className="ml-1 px-2 py-0.5 bg-amber-500/20 text-amber-400 text-[10px] font-extrabold rounded-full border border-amber-500/30">
                {statusCounts.pending}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveSubTab('menu')}
            className={`px-6 py-4 text-xs font-bold uppercase tracking-wider flex items-center gap-2 border-b-2 transition-all ${
              activeSubTab === 'menu'
                ? 'border-accentTeal text-accentTeal bg-accentTeal/5'
                : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Coffee size={15} />
            Menu Customization
          </button>
        </div>

        <div className="p-6">
          {/* ═══════════════════════════════════════════════════
              ORDERS TAB
          ═══════════════════════════════════════════════════ */}
          {activeSubTab === 'orders' && (
            <div className="space-y-4">
              {/* Status filter bar */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setOrdersFilter('all')}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold uppercase tracking-wider transition-all ${
                    ordersFilter === 'all'
                      ? 'bg-accentTeal/20 border-accentTeal/40 text-accentTeal'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  All <span className="ml-1 bg-white/10 rounded-full px-1.5 py-0.5 text-[10px]">{ordersList.length}</span>
                </button>
                {(['pending', 'preparing', 'ready', 'delivered', 'cancelled'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setOrdersFilter(s)}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold uppercase tracking-wider transition-all ${
                      ordersFilter === s
                        ? statusConfig[s].cls.replace('bg-', 'bg-').replace('/10', '/25').replace('/20', '/50')
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {s} <span className="ml-1 bg-white/10 rounded-full px-1.5 py-0.5 text-[10px]">{statusCounts[s]}</span>
                  </button>
                ))}
              </div>

              {ordersLoading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="w-8 h-8 border-2 border-accentTeal/30 border-t-accentTeal rounded-full animate-spin" />
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="text-center py-16 text-gray-500">
                  <ShoppingCart size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No orders found.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredOrders.map(order => {
                    const sc = statusConfig[order.status] || statusConfig.pending;
                    const isExpanded = expandedOrderId === order.id;
                    return (
                      <div key={order.id} className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden">
                        <button
                          onClick={() => handleToggleExpandOrder(order.id)}
                          className="w-full flex items-center gap-4 px-5 py-4 hover:bg-white/[0.04] transition-colors text-left"
                        >
                          <div className="w-10 h-10 rounded-xl bg-accentTeal/10 border border-accentTeal/20 flex items-center justify-center flex-shrink-0">
                            <span className="text-accentTeal font-bold text-xs">#{order.id}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-white text-sm truncate">{order.customerName}</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {new Date(order.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                              {(order as any).username && (
                                <span className="ml-2 text-gray-600">· @{(order as any).username}</span>
                              )}
                            </p>
                          </div>
                          <p className="font-extrabold text-accentTeal text-base flex-shrink-0">₱{order.total.toFixed(2)}</p>
                          <span className={`px-3 py-1 rounded-xl border text-[11px] font-bold uppercase tracking-wide flex-shrink-0 ${sc.cls}`}>
                            {sc.label}
                          </span>
                          <div className="text-gray-500 flex-shrink-0">
                            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="border-t border-white/10 px-5 py-5 space-y-5 bg-white/[0.02]">
                            {detailsLoading ? (
                              <div className="text-center py-8 text-gray-500 text-sm animate-pulse">Loading order details…</div>
                            ) : expandedOrderDetails ? (
                              <>
                                <div>
                                  <h6 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                                    Order Items ({expandedOrderDetails.items.length})
                                  </h6>
                                  <div className="space-y-2">
                                    {expandedOrderDetails.items.map(item => {
                                      const itemAddons = typeof item.addons === 'string'
                                        ? (() => { try { return JSON.parse(item.addons); } catch { return []; } })()
                                        : (item.addons || []);
                                      return (
                                        <div key={item.id} className="flex gap-3 bg-white/5 border border-white/10 rounded-xl p-3.5">
                                          <div className="w-9 h-9 rounded-lg bg-accentTeal/10 border border-accentTeal/10 flex items-center justify-center flex-shrink-0 text-xl">
                                            {(item as any).emoji || '🧋'}
                                          </div>
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                              <p className="text-sm font-semibold text-white truncate">{item.itemName}</p>
                                              <p className="text-sm font-extrabold text-accentTeal flex-shrink-0">₱{Number(item.subtotal).toFixed(2)}</p>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5 mt-2">
                                              <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">×{item.quantity}</span>
                                              {item.size && <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">{item.size}</span>}
                                              {item.sugarLevel && <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">🍬 Sugar {item.sugarLevel}</span>}
                                              {item.iceLevel && <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">🧊 {item.iceLevel}</span>}
                                              {itemAddons.map((a: any, i: number) => (
                                                <span key={i} className="text-[10px] px-2 py-0.5 rounded-lg bg-accentTeal/10 border border-accentTeal/20 text-accentTeal">
                                                  +{a.name} (₱{a.price})
                                                </span>
                                              ))}
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                {expandedOrderDetails.notes && (
                                  <div>
                                    <h6 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">Customer Notes</h6>
                                    <p className="text-sm text-gray-300 bg-white/5 border border-white/10 rounded-xl px-4 py-3 italic">
                                      "{expandedOrderDetails.notes}"
                                    </p>
                                  </div>
                                )}

                                {expandedOrderDetails.adminNote && (
                                  <div>
                                    <h6 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">Admin Notes</h6>
                                    <p className="text-sm text-accentTeal bg-accentTeal/5 border border-accentTeal/20 rounded-xl px-4 py-3 italic">
                                      "{expandedOrderDetails.adminNote}"
                                    </p>
                                  </div>
                                )}

                                <div className="flex items-center justify-between border-t border-white/10 pt-3">
                                  <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Order Total</span>
                                  <span className="text-2xl font-extrabold text-accentTeal">₱{expandedOrderDetails.total.toFixed(2)}</span>
                                </div>

                                {expandedOrderDetails.status !== 'cancelled' && (
                                  <div className="space-y-4 border-t border-white/10 pt-4">
                                    <div>
                                      <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500 block mb-2">
                                        Add / Edit Admin Note (Sent to customer)
                                      </label>
                                      <textarea
                                        value={statusNote}
                                        onChange={e => setStatusNote(e.target.value)}
                                        placeholder="Add instructions, desk delivery updates, or estimated wait time..."
                                        rows={2}
                                        className="w-full px-4 py-2.5 text-xs bg-white/[0.03] border border-white/10 rounded-xl focus:outline-none focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 transition-all text-white placeholder-gray-500 resize-none font-sans"
                                      />
                                      <div className="flex justify-end mt-2">
                                        <button
                                          onClick={() => handleSendOrderNote(order.id)}
                                          disabled={!statusNote.trim() || !!actionLoading}
                                          className="px-3.5 py-1.5 bg-accentTeal hover:bg-emerald-400 text-slate-900 text-[11px] font-bold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider"
                                        >
                                          Send Note
                                        </button>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mr-1">Update Status:</span>
                                      {(['pending', 'preparing', 'ready', 'delivered'] as const).map(s => {
                                        const isActive = expandedOrderDetails.status === s;
                                        const btnMap: Record<string, string> = {
                                          pending:   isActive ? 'bg-amber-500/25 border-amber-400/50 text-amber-300'   : 'bg-white/5 border-white/10 text-gray-400 hover:border-amber-400/30 hover:text-amber-400',
                                          preparing: isActive ? 'bg-blue-500/25 border-blue-400/50 text-blue-300'     : 'bg-white/5 border-white/10 text-gray-400 hover:border-blue-400/30 hover:text-blue-400',
                                          ready:     isActive ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300' : 'bg-white/5 border-white/10 text-gray-400 hover:border-emerald-400/30 hover:text-emerald-400',
                                          delivered: isActive ? 'bg-gray-500/25 border-gray-400/50 text-gray-200'     : 'bg-white/5 border-white/10 text-gray-400 hover:border-gray-400/30 hover:text-gray-300',
                                        };
                                        return (
                                          <button
                                            key={s}
                                            onClick={() => handleUpdateOrderStatus(order.id, s)}
                                            disabled={!!actionLoading}
                                            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold capitalize transition-all disabled:cursor-not-allowed ${btnMap[s]}`}
                                          >
                                            {s}
                                          </button>
                                        );
                                      })}
                                      <div className="ml-auto">
                                        <button
                                          onClick={() => handleCancelOrder(order.id)}
                                          disabled={!!actionLoading}
                                          className="px-3 py-1.5 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-semibold transition-all disabled:opacity-50"
                                        >
                                          Cancel Order
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════
              MENU TAB
          ═══════════════════════════════════════════════════ */}
          {activeSubTab === 'menu' && (
            <div className="flex flex-col h-full min-h-[500px]">
              {menuLoading ? (
                <div className="flex items-center justify-center py-20">
                  <div className="w-8 h-8 border-2 border-accentTeal/30 border-t-accentTeal rounded-full animate-spin" />
                </div>
              ) : (
                <div className="flex h-full gap-5">
                  {/* Shop Sidebar */}
                  <div className="w-44 flex-shrink-0 border-r border-white/5 flex flex-col gap-1 pr-4 overflow-y-auto custom-scrollbar">
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mb-2">Shops</p>
                    {menuShops.map(shop => (
                      <button
                        key={shop.id}
                        onClick={() => setActiveMenuShopId(shop.id)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left w-full ${
                          activeMenuShopId === shop.id
                            ? 'bg-accentTeal/10 text-accentTeal border border-accentTeal/25'
                            : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <span className="text-base flex-shrink-0">{shop.logoEmoji}</span>
                        <span className="truncate">{shop.name}</span>
                      </button>
                    ))}
                    <button
                      onClick={() => { setEditingShop({}); setShopName(''); setShopSlug(''); setShopLogoEmoji('☕'); setShopBrandColor('#FF6B35'); }}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 mt-2 border border-dashed border-accentTeal/40 hover:border-accentTeal hover:bg-accentTeal/5 text-accentTeal rounded-xl text-xs font-semibold transition-all w-full"
                    >
                      + Add Shop
                    </button>

                    <div className="border-t border-white/5 my-2" />
                    <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mb-1">Settings</p>
                    <button
                      onClick={() => setActiveMenuShopId(-1)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left w-full ${
                        activeMenuShopId === -1
                          ? 'bg-accentTeal/10 text-accentTeal border border-accentTeal/25'
                          : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <span className="text-base flex-shrink-0">⚙️</span>
                      <span className="truncate">Global Options</span>
                    </button>
                  </div>

                  {/* Shop Content Panel */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {activeMenuShopId === -1 && (
                      <div className="space-y-8">
                        <div className="flex items-center gap-3 border-b border-white/5 pb-4">
                          <div className="w-10 h-10 rounded-xl bg-accentTeal/10 border border-accentTeal/20 flex items-center justify-center">
                            <span className="text-xl">⚙️</span>
                          </div>
                          <div>
                            <h4 className="text-base font-bold text-white">Global Menu Options</h4>
                            <p className="text-[11px] text-gray-500">Configure global sizes, addons, sugar levels, and ice levels</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {/* Sizes */}
                          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-bold text-white uppercase tracking-wider">Sizes</h5>
                              <button
                                onClick={() => { setEditingSize({}); setSizeName(''); setSizePrice('0'); }}
                                className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-950 text-[10px] font-bold rounded-lg"
                              >+ Add Size</button>
                            </div>
                            <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                              {sizes.map((s: any) => (
                                <div key={s.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                  <div>
                                    <p className="font-bold text-white">{s.name}</p>
                                    <p className="text-gray-500 mt-0.5 text-[10px]">Adjustment: +₱{parseFloat(s.priceAdjustment).toFixed(2)}</p>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button onClick={() => { setEditingSize(s); setSizeName(s.name); setSizePrice(s.priceAdjustment.toString()); }} className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"><Edit3 size={12} /></button>
                                    <button onClick={() => handleDeleteSize(s.id)} className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"><Trash2 size={12} /></button>
                                  </div>
                                </div>
                              ))}
                              {sizes.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No sizes configured.</p>}
                            </div>
                          </div>

                          {/* Addons */}
                          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-bold text-white uppercase tracking-wider">Addons / Toppings</h5>
                              <button
                                onClick={() => { setEditingAddon({}); setAddonName(''); setAddonPrice('0'); setAddonEmoji('🫧'); }}
                                className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-950 text-[10px] font-bold rounded-lg"
                              >+ Add Addon</button>
                            </div>
                            <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                              {addons.map((a: any) => (
                                <div key={a.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                  <div className="flex items-center gap-2.5">
                                    <span className="text-base">{a.emoji}</span>
                                    <div>
                                      <p className="font-bold text-white">{a.name}</p>
                                      <p className="text-gray-500 mt-0.5 text-[10px]">+₱{parseFloat(a.price).toFixed(2)}</p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <button onClick={() => { setEditingAddon(a); setAddonName(a.name); setAddonPrice(a.price.toString()); setAddonEmoji(a.emoji); }} className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"><Edit3 size={12} /></button>
                                    <button onClick={() => handleDeleteAddon(a.id)} className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"><Trash2 size={12} /></button>
                                  </div>
                                </div>
                              ))}
                              {addons.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No addons configured.</p>}
                            </div>
                          </div>

                          {/* Sugar Levels */}
                          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-bold text-white uppercase tracking-wider">Sugar Levels</h5>
                              <button onClick={() => { setEditingSugar({}); setSugarName(''); }} className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-950 text-[10px] font-bold rounded-lg">+ Add Sugar</button>
                            </div>
                            <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                              {sugarLevels.map((s: any) => (
                                <div key={s.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                  <p className="font-bold text-white">{s.name}</p>
                                  <div className="flex items-center gap-1.5">
                                    <button onClick={() => { setEditingSugar(s); setSugarName(s.name); }} className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"><Edit3 size={12} /></button>
                                    <button onClick={() => handleDeleteSugar(s.id)} className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"><Trash2 size={12} /></button>
                                  </div>
                                </div>
                              ))}
                              {sugarLevels.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No sugar levels configured.</p>}
                            </div>
                          </div>

                          {/* Ice Levels */}
                          <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-bold text-white uppercase tracking-wider">Ice Levels</h5>
                              <button onClick={() => { setEditingIce({}); setIceName(''); }} className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-950 text-[10px] font-bold rounded-lg">+ Add Ice</button>
                            </div>
                            <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                              {iceLevels.map((i: any) => (
                                <div key={i.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                  <p className="font-bold text-white">{i.name}</p>
                                  <div className="flex items-center gap-1.5">
                                    <button onClick={() => { setEditingIce(i); setIceName(i.name); }} className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"><Edit3 size={12} /></button>
                                    <button onClick={() => handleDeleteIce(i.id)} className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"><Trash2 size={12} /></button>
                                  </div>
                                </div>
                              ))}
                              {iceLevels.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No ice levels configured.</p>}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {menuShops.filter(s => s.id === activeMenuShopId).map(shop => (
                      <div key={shop.id} className="space-y-6">
                        {/* Shop Banner */}
                        <div
                          className={`relative rounded-2xl overflow-hidden border-2 transition-all ${
                            shopImageDraggingId === shop.id
                              ? 'border-accentTeal border-dashed scale-[1.01]'
                              : 'border-white/10 border-dashed hover:border-accentTeal/40'
                          }`}
                          onDragOver={e => { e.preventDefault(); setShopImageDraggingId(shop.id); }}
                          onDragLeave={() => setShopImageDraggingId(null)}
                          onDrop={e => {
                            e.preventDefault();
                            const file = e.dataTransfer.files[0];
                            if (file && file.type.startsWith('image/')) handleShopImageUpload(shop.id, file);
                            else setShopImageDraggingId(null);
                          }}
                        >
                          <div className="h-32 flex items-center justify-center relative" style={{ background: `linear-gradient(135deg, ${shop.brandColor}22, ${shop.brandColor}08)` }}>
                            {toImageUrl(shop.imageKey) && <img src={toImageUrl(shop.imageKey)!} alt={shop.name} className="absolute inset-0 w-full h-full object-cover" />}
                            <div className={`relative z-10 flex flex-col items-center gap-1 ${toImageUrl(shop.imageKey) ? 'bg-black/40 backdrop-blur-sm rounded-xl px-4 py-2' : ''}`}>
                              <span className="text-4xl">{shop.logoEmoji}</span>
                              <p className="text-sm font-bold text-white">{shop.name}</p>
                              <div className="flex items-center gap-1.5 mt-1 select-none">
                                <button
                                  onClick={e => { e.stopPropagation(); setEditingShop(shop); setShopName(shop.name); setShopSlug(shop.slug); setShopLogoEmoji(shop.logoEmoji); setShopBrandColor(shop.brandColor); }}
                                  className="p-1 px-2 bg-white/10 hover:bg-white/20 rounded text-[9px] font-bold text-white flex items-center gap-1 transition-all"
                                ><Edit3 size={10} /> Edit Details</button>
                                <button
                                  onClick={e => { e.stopPropagation(); handleDeleteShop(shop.id); }}
                                  className="p-1 px-2 bg-red-500/20 hover:bg-red-500/40 rounded text-[9px] font-bold text-red-300 flex items-center gap-1 transition-all"
                                ><Trash2 size={10} /> Delete Shop</button>
                              </div>
                            </div>
                            <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-black/50 backdrop-blur-sm">
                              <div className="flex flex-col items-center gap-2">
                                {shopUploadingId === shop.id ? (
                                  <div className="w-6 h-6 border-2 border-accentTeal/30 border-t-accentTeal rounded-full animate-spin" />
                                ) : (
                                  <>
                                    <Upload className="text-accentTeal" size={24} />
                                    <p className="text-xs text-white font-semibold">Drag & drop or</p>
                                    <button onClick={() => shopFileInputRefs.current[shop.id]?.click()} className="px-3 py-1.5 bg-accentTeal text-slate-950 rounded-lg text-xs font-bold">Browse Image</button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <input type="file" accept="image/*" className="hidden" ref={el => { shopFileInputRefs.current[shop.id] = el; }} onChange={e => { const file = e.target.files?.[0]; if (file) handleShopImageUpload(shop.id, file); }} />
                          <div className="px-4 py-2 bg-black/20 flex items-center gap-2">
                            <FileImage size={12} className="text-gray-400" />
                            <p className="text-[10px] text-gray-400">
                              {toImageUrl(shop.imageKey) ? 'Shop banner uploaded — hover to replace' : 'No banner — hover image area to upload'}
                            </p>
                          </div>
                        </div>

                        {/* Categories & Items */}
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                          <div className="flex items-center gap-2">
                            <Store className="text-accentTeal" size={16} />
                            <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">Shop Categories</h4>
                          </div>
                          <button
                            onClick={() => { setEditingCategory({ shopId: shop.id }); setCategoryName(''); setCategorySortOrder(shop.categories?.length || 0); }}
                            className="px-3 py-1.5 bg-accentTeal hover:bg-emerald-400 text-slate-950 text-[11px] font-bold rounded-xl transition-all uppercase tracking-wider flex items-center gap-1"
                          >+ Add Category</button>
                        </div>

                        {shop.categories?.map((cat: any) => (
                          <div key={cat.id} className="space-y-3">
                            <div className="flex items-center gap-2">
                              <div className="w-1 h-4 rounded-full" style={{ backgroundColor: shop.brandColor }} />
                              <h5 className="text-xs font-bold text-white/80 uppercase tracking-wider">{cat.name}</h5>
                              <span className="text-[10px] text-gray-500 font-mono">({cat.items?.length ?? 0} items)</span>
                              <div className="flex items-center gap-1 ml-2">
                                <button onClick={() => { setEditingCategory(cat); setCategoryName(cat.name); setCategorySortOrder(cat.sortOrder || 0); }} className="p-1 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-all"><Edit3 size={10} /></button>
                                <button onClick={() => handleDeleteCategory(cat.id)} className="p-1 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded transition-all"><Trash2 size={10} /></button>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                              <button
                                onClick={() => {
                                  const placeholder: any = { id: undefined, categoryId: cat.id, name: '', price: 0, description: '', emoji: '🧋', isAvailable: true, imageKey: null, allowSize: true, allowSugar: true, allowIce: true, allowAddons: true };
                                  setEditingItem(placeholder); setEditingName(''); setEditingPrice('0'); setEditingDescription(''); setEditingEmoji('🧋'); setEditingAvailable(true); setItemUploadFile(null);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-accentTeal hover:bg-accentTeal/80 text-white text-xs font-semibold transition-all"
                              >+ Add New Item</button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                              {cat.items?.map((item: any) => {
                                const imgUrl = toImageUrl(item.imageKey);
                                return (
                                  <div key={item.id} className="group bg-white/[0.02] border border-white/5 rounded-xl overflow-hidden hover:border-white/10 hover:bg-white/[0.04] transition-all cursor-pointer" onClick={() => openItemEditor(item)}>
                                    <div className="relative aspect-video flex items-center justify-center overflow-hidden" style={{ background: `linear-gradient(135deg, ${shop.brandColor}18, ${shop.brandColor}06)` }}>
                                      {imgUrl ? <img src={imgUrl} alt={item.name} className="w-full h-full object-cover" /> : <span className="text-4xl">{item.emoji}</span>}
                                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                        <Edit3 size={16} className="text-white" />
                                        <span className="text-xs text-white font-semibold">Edit Item</span>
                                      </div>
                                      {!item.isAvailable && (
                                        <div className="absolute top-1.5 left-1.5">
                                          <span className="text-[9px] bg-red-500/90 text-white font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wide">Unavailable</span>
                                        </div>
                                      )}
                                      {imgUrl && (
                                        <div className="absolute top-1.5 right-1.5">
                                          <span className="text-[9px] bg-accentTeal/90 text-slate-900 font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wide flex items-center gap-1"><ImageIcon size={8} /> IMG</span>
                                        </div>
                                      )}
                                    </div>
                                    <div className="p-3">
                                      <p className="text-xs font-bold text-white/90 truncate">{item.name}</p>
                                      <p className="text-[11px] font-mono mt-0.5" style={{ color: shop.brandColor }}>₱{item.price.toFixed(0)}</p>
                                      {item.description && <p className="text-[10px] text-gray-500 truncate mt-0.5">{item.description}</p>}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
          EDIT MENU ITEM MODAL
      ═══════════════════════════════════════════════════════ */}
      {editingItem && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 flex-shrink-0">
              <div className="flex items-center gap-2">
                <Coffee size={16} className="text-accentTeal" />
                <h3 className="text-sm font-bold text-white">{editingItem.id ? 'Edit Menu Item' : 'Add New Item'}</h3>
              </div>
              <button onClick={() => setEditingItem(null)} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-all"><X size={16} /></button>
            </div>
            <div className="overflow-y-auto custom-scrollbar flex-1">
              {/* Image Upload */}
              <div
                className={`relative mx-5 mt-5 rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${itemImageDragging ? 'border-accentTeal border-dashed scale-[1.01]' : 'border-white/10 border-dashed hover:border-accentTeal/40'}`}
                onDragOver={e => { e.preventDefault(); setItemImageDragging(true); }}
                onDragLeave={() => setItemImageDragging(false)}
                onDrop={e => { e.preventDefault(); setItemImageDragging(false); const file = e.dataTransfer.files[0]; if (file && file.type.startsWith('image/')) setItemUploadFile(file); }}
                onClick={() => itemFileInputRef.current?.click()}
              >
                <div className="h-44 flex items-center justify-center relative bg-white/[0.02]">
                  {itemUploadFile ? (
                    <img src={URL.createObjectURL(itemUploadFile)} className="absolute inset-0 w-full h-full object-cover" alt="preview" />
                  ) : toImageUrl(editingItem.imageKey) ? (
                    <img src={toImageUrl(editingItem.imageKey)!} className="absolute inset-0 w-full h-full object-cover" alt={editingItem.name} />
                  ) : (
                    <span className="text-6xl">{editingEmoji}</span>
                  )}
                  <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 transition-opacity ${itemImageDragging ? 'opacity-100 bg-accentTeal/20' : 'opacity-0 hover:opacity-100 bg-black/50'} backdrop-blur-[2px]`}>
                    <Upload size={28} className="text-accentTeal" />
                    <p className="text-xs text-white font-semibold">Drop image here</p>
                    <p className="text-[10px] text-gray-300">or click to browse</p>
                  </div>
                </div>
                <input type="file" accept="image/*" className="hidden" ref={itemFileInputRef} onChange={e => { const file = e.target.files?.[0]; if (file) setItemUploadFile(file); }} />
                <div className="px-4 py-2 bg-black/20 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <FileImage size={11} className="text-gray-400" />
                    <p className="text-[10px] text-gray-400">
                      {itemUploadFile ? `New image: ${itemUploadFile.name}` : toImageUrl(editingItem.imageKey) ? 'Current image — click/drag to replace' : 'No image — click or drag to upload'}
                    </p>
                  </div>
                  {itemUploadFile && (
                    <button type="button" onClick={e => { e.stopPropagation(); setItemUploadFile(null); }} className="text-[10px] text-red-400 hover:text-red-300 font-semibold">Remove</button>
                  )}
                </div>
              </div>
              {/* Form Fields */}
              <div className="px-5 py-4 space-y-4 text-xs">
                <div className="grid grid-cols-[1fr_auto] gap-3">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-gray-400 font-semibold"><Tag size={11} /> Item Name</label>
                    <input type="text" value={editingName} onChange={e => setEditingName(e.target.value)} className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all" />
                  </div>
                  <div className="space-y-1.5 w-20">
                    <label className="text-gray-400 font-semibold block">Emoji</label>
                    <input type="text" value={editingEmoji} onChange={e => setEditingEmoji(e.target.value)} className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white text-center text-lg focus:outline-none focus:border-accentTeal/50 transition-all font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-gray-400 font-semibold"><DollarSign size={11} /> Price (₱)</label>
                    <input type="number" min="0" step="0.01" value={editingPrice} onChange={e => setEditingPrice(e.target.value)} className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-gray-400 font-semibold block">Availability</label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setEditingAvailable(true)} className={`flex-1 py-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${editingAvailable ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400' : 'bg-white/[0.02] border-white/10 text-gray-500 hover:text-white'}`}><CheckCircle size={12} /> On</button>
                      <button type="button" onClick={() => setEditingAvailable(false)} className={`flex-1 py-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${!editingAvailable ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-white/[0.02] border-white/10 text-gray-500 hover:text-white'}`}><XCircle size={12} /> Off</button>
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-gray-400 font-semibold block">Description</label>
                  <textarea value={editingDescription} onChange={e => setEditingDescription(e.target.value)} rows={2} placeholder="Optional short description shown to customers..." className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all resize-none placeholder-gray-600" />
                </div>
                <div className="space-y-2 border-t border-white/5 pt-3">
                  <label className="text-gray-400 font-semibold block mb-1">Customizations Allowed</label>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-300">
                    {[
                      { label: 'Allow Sizes', checked: editingAllowSize, onChange: setEditingAllowSize },
                      { label: 'Allow Sugar Levels', checked: editingAllowSugar, onChange: setEditingAllowSugar },
                      { label: 'Allow Ice Levels', checked: editingAllowIce, onChange: setEditingAllowIce },
                      { label: 'Allow Addons', checked: editingAllowAddons, onChange: setEditingAllowAddons },
                    ].map(field => (
                      <label key={field.label} className="flex items-center gap-2 cursor-pointer p-2 bg-white/[0.02] border border-white/5 rounded-lg hover:bg-white/5">
                        <input type="checkbox" checked={field.checked} onChange={e => field.onChange(e.target.checked)} className="rounded border-white/20 bg-transparent text-accentTeal focus:ring-accentTeal" />
                        <span>{field.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-3 px-5 py-4 border-t border-white/5 flex-shrink-0">
              {editingItem.id && (
                <button type="button" onClick={handleDeleteItem} className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 hover:border-red-500/40 rounded-xl text-xs font-bold text-red-400 transition-colors flex items-center justify-center gap-1.5">
                  <Trash2 size={14} /> Delete
                </button>
              )}
              <button type="button" onClick={() => setEditingItem(null)} className="flex-1 py-2.5 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-all">Cancel</button>
              <button type="button" onClick={handleSaveItem} disabled={savingItem} className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${saveItemSuccess ? 'bg-emerald-500 text-white' : 'bg-accentTeal hover:bg-emerald-400 text-slate-950'}`}>
                {savingItem ? <><div className="w-3.5 h-3.5 border-2 border-slate-700/40 border-t-slate-700 rounded-full animate-spin" /> Saving...</> : saveItemSuccess ? <><CheckCircle size={14} /> Saved!</> : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Small Editing Modals ────────────────────────────────── */}
      {editingSize && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingSize.id ? 'Edit Size' : 'Add Size'}</h3>
              <button onClick={() => setEditingSize(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Size Name</label><input type="text" value={sizeName} onChange={e => setSizeName(e.target.value)} placeholder="e.g. Medium, Large" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
              <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Price Adjustment (₱)</label><input type="number" min="0" step="0.01" value={sizePrice} onChange={e => setSizePrice(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingSize(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white">Cancel</button>
              <button onClick={handleSaveSize} disabled={!sizeName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}
      {editingAddon && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingAddon.id ? 'Edit Addon' : 'Add Addon'}</h3>
              <button onClick={() => setEditingAddon(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Addon Name</label><input type="text" value={addonName} onChange={e => setAddonName(e.target.value)} placeholder="e.g. Pearls, Pudding" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
                <div className="space-y-1.5 w-16"><label className="text-gray-400 font-semibold block text-center">Emoji</label><input type="text" value={addonEmoji} onChange={e => setAddonEmoji(e.target.value)} className="w-full px-2 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white text-center text-base focus:outline-none" /></div>
              </div>
              <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Price (₱)</label><input type="number" min="0" step="0.01" value={addonPrice} onChange={e => setAddonPrice(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingAddon(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white">Cancel</button>
              <button onClick={handleSaveAddon} disabled={!addonName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}
      {editingSugar && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingSugar.id ? 'Edit Sugar Level' : 'Add Sugar Level'}</h3>
              <button onClick={() => setEditingSugar(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-1.5 text-xs"><label className="text-gray-400 font-semibold">Sugar Level Name</label><input type="text" value={sugarName} onChange={e => setSugarName(e.target.value)} placeholder="e.g. 50%, Less Sweet" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingSugar(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white">Cancel</button>
              <button onClick={handleSaveSugar} disabled={!sugarName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}
      {editingIce && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingIce.id ? 'Edit Ice Level' : 'Add Ice Level'}</h3>
              <button onClick={() => setEditingIce(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-1.5 text-xs"><label className="text-gray-400 font-semibold">Ice Level Name</label><input type="text" value={iceName} onChange={e => setIceName(e.target.value)} placeholder="e.g. Less Ice, Normal Ice" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingIce(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white">Cancel</button>
              <button onClick={handleSaveIce} disabled={!iceName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}
      {editingShop && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingShop.id ? 'Edit Shop Details' : 'Add Shop'}</h3>
              <button onClick={() => setEditingShop(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Shop Name</label><input type="text" value={shopName} onChange={e => setShopName(e.target.value)} placeholder="e.g. Starbucks, Boba Shop" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
              {!editingShop.id && (
                <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Slug (Unique URL identifier)</label><input type="text" value={shopSlug} onChange={e => setShopSlug(e.target.value)} placeholder="e.g. starbucks, boba-shop" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
              )}
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Brand Color (Hex Code)</label><input type="text" value={shopBrandColor} onChange={e => setShopBrandColor(e.target.value)} placeholder="e.g. #FF6B35" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
                <div className="space-y-1.5 w-16"><label className="text-gray-400 font-semibold block text-center">Emoji</label><input type="text" value={shopLogoEmoji} onChange={e => setShopLogoEmoji(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white text-center text-base focus:outline-none focus:border-accentTeal/50 font-mono" /></div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingShop(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white">Cancel</button>
              <button onClick={handleSaveShop} disabled={!shopName.trim() || !shopBrandColor.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}
      {editingCategory && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingCategory.id ? 'Edit Category' : 'Add Category'}</h3>
              <button onClick={() => setEditingCategory(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Select Shop</label>
                <select value={editingCategory.shopId || ''} onChange={e => setEditingCategory({ ...editingCategory, shopId: parseInt(e.target.value, 10) })} className="w-full px-3 py-2.5 bg-[#0c0c24] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" disabled={!!editingCategory.id}>
                  <option value="" disabled>Select a Shop</option>
                  {menuShops.map(s => <option key={s.id} value={s.id}>{s.logoEmoji} {s.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Category Name</label><input type="text" value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="e.g. Milk Tea, Coffee" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
              <div className="space-y-1.5"><label className="text-gray-400 font-semibold">Sort Order</label><input type="number" value={categorySortOrder} onChange={e => setCategorySortOrder(parseInt(e.target.value, 10))} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" /></div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingCategory(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white">Cancel</button>
              <button onClick={handleSaveCategory} disabled={!categoryName.trim() || !editingCategory.shopId} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MenuOrderAdminDashboard;
