import React, { useEffect, useState, useRef, useCallback } from 'react';
import api, { adminAPI, ordersAPI } from '../services/api';
import { AdminStats, User, Room, Order } from '../types';
import {
  Users, MessageSquare, Shield, Trash2, ChevronRight, Activity, ArrowLeft,
  ShoppingCart, ChevronDown, ChevronUp, X, Coffee, Upload, ImageIcon,
  CheckCircle, XCircle, Edit3, Store, Tag, DollarSign, FileImage, File,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog, { useConfirm } from './ConfirmDialog';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [roomsList, setRoomsList] = useState<Room[]>([]);
  const [ordersList, setOrdersList] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'rooms' | 'orders' | 'menu'>('users');
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [expandedOrderDetails, setExpandedOrderDetails] = useState<Order | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string>('');
  const { confirmState, askConfirm } = useConfirm();

  // ── Menu Customizer State ──────────────────────────────────────
  const [menuShops, setMenuShops] = useState<any[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [activeMenuShopId, setActiveMenuShopId] = useState<number | null>(null);
  // Item editing modal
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
  // New state for menu customizations
  const [addons, setAddons] = useState<any[]>([]);
  const [sizes, setSizes] = useState<any[]>([]);
  const [sugarLevels, setSugarLevels] = useState<any[]>([]);
  const [iceLevels, setIceLevels] = useState<any[]>([]);
  // Shop banner editing
  const [shopUploadingId, setShopUploadingId] = useState<number | null>(null);
  const [shopImageDraggingId, setShopImageDraggingId] = useState<number | null>(null);
  const itemFileInputRef = useRef<HTMLInputElement>(null);
  const shopFileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  // ── End Menu State ─────────────────────────────────────────────

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, usersRes, roomsRes, ordersRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getUsers(),
        adminAPI.getRooms(),
        ordersAPI.getOrders(),
      ]);
      setStats(statsRes.data);
      setUsersList(usersRes.data);
      setRoomsList(roomsRes.data);
      setOrdersList(ordersRes.data);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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
    if (activeSubTab === 'menu') {
      fetchMenuData();
      fetchCustomizations();
    }
  }, [activeSubTab, fetchMenuData, fetchCustomizations]);

  // ── Item Save ──────────────────────────────────────────────────
  const handleSaveItem = async () => {
    if (!editingItem) return;
    setSavingItem(true);
    setSaveItemSuccess(false);
    try {
      let itemId = editingItem.id;
      if (itemId) {
        await api.patch(`/admin/menu/items/${itemId}`, {
          name: editingName,
          price: parseFloat(editingPrice),
          description: editingDescription,
          emoji: editingEmoji,
          isAvailable: editingAvailable,
          allowSize: editingAllowSize,
          allowSugar: editingAllowSugar,
          allowIce: editingAllowIce,
          allowAddons: editingAllowAddons,
        });
      } else {
        const res = await api.post('/admin/menu/items', {
          categoryId: editingItem.categoryId,
          name: editingName,
          price: parseFloat(editingPrice),
          description: editingDescription,
          emoji: editingEmoji,
          isAvailable: editingAvailable,
          allowSize: editingAllowSize,
          allowSugar: editingAllowSugar,
          allowIce: editingAllowIce,
          allowAddons: editingAllowAddons,
        });
        itemId = res.data.id;
      }

      if (itemUploadFile && itemId) {
        const fd = new FormData();
        fd.append('file', itemUploadFile);
        await api.post(`/admin/menu/items/${itemId}/image`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      await fetchMenuData();
      setSaveItemSuccess(true);
      setTimeout(() => {
        setEditingItem(null);
        setSaveItemSuccess(false);
      }, 800);
    } catch (err) {
      console.error('Error saving item:', err);
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = () => {
    if (!editingItem || !editingItem.id) return;
    askConfirm({
      title: 'Delete Menu Item',
      message: `Permanently delete "${editingItem.name}"? This cannot be undone.`,
      confirmLabel: 'Delete Item',
      variant: 'danger',
      onConfirm: async () => {
        setSavingItem(true);
        try {
          await api.delete(`/admin/menu/items/${editingItem.id}`);
          await fetchMenuData();
          setEditingItem(null);
        } catch (err) {
          console.error('Error deleting item:', err);
        } finally {
          setSavingItem(false);
        }
      },
    });
  };

  // ── Shop Banner Upload ─────────────────────────────────────────
  const handleShopImageUpload = async (shopId: number, file: File) => {
    setShopUploadingId(shopId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/admin/menu/shops/${shopId}/image`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchMenuData();
    } catch (err) {
      console.error('Error uploading shop image:', err);
      alert('Failed to upload shop image.');
    } finally {
      setShopUploadingId(null);
      setShopImageDraggingId(null);
    }
  };

  // ── Open Item Editor ───────────────────────────────────────────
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

  // Shop & Category Customization States
  const [editingShop, setEditingShop] = useState<any | null>(null);
  const [shopName, setShopName] = useState('');
  const [shopSlug, setShopSlug] = useState('');
  const [shopLogoEmoji, setShopLogoEmoji] = useState('☕');
  const [shopBrandColor, setShopBrandColor] = useState('#FF6B35');

  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categorySortOrder, setCategorySortOrder] = useState<number>(0);

  // Customization Editing Modals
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

  // CRUD for Sizes
  const handleSaveSize = async () => {
    try {
      if (editingSize.id) {
        await adminAPI.updateSize(editingSize.id, { name: sizeName, priceAdjustment: parseFloat(sizePrice) });
      } else {
        await adminAPI.createSize({ name: sizeName, priceAdjustment: parseFloat(sizePrice) });
      }
      setEditingSize(null);
      fetchCustomizations();
    } catch (err) {
      console.error('Failed to save size:', err);
    }
  };

  const handleDeleteSize = (id: number) => {
    const s = sizes.find((x) => x.id === id);
    askConfirm({
      title: 'Delete Size Option',
      message: `Remove size "${s?.name || 'this size'}" from the menu?`,
      confirmLabel: 'Delete',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await adminAPI.deleteSize(id);
          fetchCustomizations();
        } catch (err) {
          console.error('Failed to delete size:', err);
        }
      },
    });
  };

  // CRUD for Addons
  const handleSaveAddon = async () => {
    try {
      if (editingAddon.id) {
        await adminAPI.updateAddon(editingAddon.id, { name: addonName, price: parseFloat(addonPrice), emoji: addonEmoji });
      } else {
        await adminAPI.createAddon({ name: addonName, price: parseFloat(addonPrice), emoji: addonEmoji });
      }
      setEditingAddon(null);
      fetchCustomizations();
    } catch (err) {
      console.error('Failed to save addon:', err);
    }
  };

  const handleDeleteAddon = (id: number) => {
    const a = addons.find((x) => x.id === id);
    askConfirm({
      title: 'Delete Add-on',
      message: `Remove add-on "${a?.name || 'this add-on'}" from the menu?`,
      confirmLabel: 'Delete',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await adminAPI.deleteAddon(id);
          fetchCustomizations();
        } catch (err) {
          console.error('Failed to delete addon:', err);
        }
      },
    });
  };

  // CRUD for Sugar Levels
  const handleSaveSugar = async () => {
    try {
      if (editingSugar.id) {
        await adminAPI.updateSugarLevel(editingSugar.id, { name: sugarName });
      } else {
        await adminAPI.createSugarLevel({ name: sugarName });
      }
      setEditingSugar(null);
      fetchCustomizations();
    } catch (err) {
      console.error('Failed to save sugar level:', err);
    }
  };

  const handleDeleteSugar = (id: number) => {
    const s = sugarLevels.find((x) => x.id === id);
    askConfirm({
      title: 'Delete Sugar Level',
      message: `Remove sugar level "${s?.name || 'this option'}" from the menu?`,
      confirmLabel: 'Delete',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await adminAPI.deleteSugarLevel(id);
          fetchCustomizations();
        } catch (err) {
          console.error('Failed to delete sugar level:', err);
        }
      },
    });
  };

  // CRUD for Ice Levels
  const handleSaveIce = async () => {
    try {
      if (editingIce.id) {
        await adminAPI.updateIceLevel(editingIce.id, { name: iceName });
      } else {
        await adminAPI.createIceLevel({ name: iceName });
      }
      setEditingIce(null);
      fetchCustomizations();
    } catch (err) {
      console.error('Failed to save ice level:', err);
    }
  };

  const handleDeleteIce = (id: number) => {
    const ice = iceLevels.find((x) => x.id === id);
    askConfirm({
      title: 'Delete Ice Level',
      message: `Remove ice level "${ice?.name || 'this option'}" from the menu?`,
      confirmLabel: 'Delete',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await adminAPI.deleteIceLevel(id);
          fetchCustomizations();
        } catch (err) {
          console.error('Failed to delete ice level:', err);
        }
      },
    });
  };

  // CRUD for Shops
  const handleSaveShop = async () => {
    try {
      if (editingShop.id) {
        await adminAPI.updateShop(editingShop.id, { name: shopName, logoEmoji: shopLogoEmoji, brandColor: shopBrandColor });
      } else {
        const res = await adminAPI.createShop({ name: shopName, slug: shopSlug, logoEmoji: shopLogoEmoji, brandColor: shopBrandColor });
        setActiveMenuShopId(res.data.id);
      }
      setEditingShop(null);
      fetchMenuData();
    } catch (err) {
      console.error('Failed to save shop:', err);
    }
  };

  const handleDeleteShop = (id: number) => {
    const shop = menuShops.find((s) => s.id === id);
    askConfirm({
      title: 'Delete Shop',
      message: `Permanently delete "${shop?.name || 'this shop'}"? All categories, menu items, and their images will be permanently removed. This cannot be undone.`,
      confirmLabel: 'Delete Shop',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await adminAPI.deleteShop(id);
          setActiveMenuShopId(null);
          fetchMenuData();
        } catch (err) {
          console.error('Failed to delete shop:', err);
        }
      },
    });
  };

  // CRUD for Categories
  const handleSaveCategory = async () => {
    try {
      if (editingCategory.id) {
        await adminAPI.updateCategory(editingCategory.id, { name: categoryName, sortOrder: categorySortOrder });
      } else {
        await adminAPI.createCategory({ shopId: editingCategory.shopId, name: categoryName, sortOrder: categorySortOrder });
      }
      setEditingCategory(null);
      fetchMenuData();
    } catch (err) {
      console.error('Failed to save category:', err);
    }
  };

  const handleDeleteCategory = (id: number) => {
    const cat = menuShops.flatMap((s: any) => s.categories || []).find((c: any) => c.id === id);
    askConfirm({
      title: 'Delete Category',
      message: `Permanently delete category "${cat?.name || 'this category'}"? All menu items inside it will be permanently removed.`,
      confirmLabel: 'Delete Category',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await adminAPI.deleteCategory(id);
          fetchMenuData();
        } catch (err) {
          console.error('Failed to delete category:', err);
        }
      },
    });
  };

  // ── Image Key → URL helper ─────────────────────────────────────
  const toImageUrl = (key: string | null | undefined) => {
    if (!key) return null;
    if (key.startsWith('http')) return key;
    return key.startsWith('/') ? key : `/${key}`;
  };


  const handleDeleteUser = (id: number) => {
    const usr = usersList.find((u) => u.id === id);
    askConfirm({
      title: 'Delete User Account',
      message: `Permanently delete "${usr?.displayName || usr?.username || 'this user'}"? All their messages will be removed or reassigned to System. This cannot be undone.`,
      confirmLabel: 'Delete User',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(`user-${id}`);
        try {
          await adminAPI.deleteUser(id);
          setUsersList((prev) => prev.filter((u) => u.id !== id));
          // Refetch stats to keep metrics accurate
          const statsRes = await adminAPI.getStats();
          setStats(statsRes.data);
        } catch (err) {
          console.error('Error deleting user:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleUpdateUserRole = (userId: number, newRole: string) => {
    const usr = usersList.find((u) => u.id === userId);
    const currentRole = usr?.role || (usr?.isAdmin ? 'admin' : 'user');
    askConfirm({
      title: 'Change User Role',
      message: `Change role of "${usr?.displayName || usr?.username}" from "${currentRole}" to "${newRole}"?`,
      confirmLabel: 'Change Role',
      variant: 'warning',
      onConfirm: async () => {
        setActionLoading(`role-${userId}`);
        try {
          const res = await adminAPI.updateUserRole(userId, newRole);
          setUsersList((prev) =>
            prev.map((u) =>
              u.id === userId
                ? { ...u, role: newRole, isAdmin: res.data.isAdmin ?? (newRole === 'admin') }
                : u
            )
          );
        } catch (err: any) {
          console.error('Error updating user role:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleToggleAdminRole = (usr: User) => {
    if (usr.username === 'admin') return;
    const newRole = usr.isAdmin || usr.role === 'admin' ? 'user' : 'admin';
    const action = newRole === 'admin' ? 'Grant admin privileges to' : 'Revoke admin privileges from';
    askConfirm({
      title: newRole === 'admin' ? 'Grant Admin Access' : 'Revoke Admin Access',
      message: `${action} "${usr.displayName || usr.username}"? This will ${newRole === 'admin' ? 'give them full administrative access to the system.' : 'remove their administrative access.'}`,
      confirmLabel: newRole === 'admin' ? 'Grant Admin' : 'Revoke Admin',
      variant: newRole === 'admin' ? 'warning' : 'danger',
      onConfirm: async () => {
        setActionLoading(`role-${usr.id}`);
        try {
          const res = await adminAPI.updateUserRole(usr.id, newRole);
          const updatedIsAdmin = res.data.isAdmin ?? (newRole === 'admin');
          const updatedRole = res.data.role || newRole;
          setUsersList((prev) =>
            prev.map((u) =>
              u.id === usr.id ? { ...u, role: updatedRole, isAdmin: updatedIsAdmin } : u
            )
          );
        } catch (err: any) {
          console.error('Error toggling admin role:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  const handleDeleteRoom = (id: number) => {
    const rm = roomsList.find((r) => r.id === id);
    askConfirm({
      title: 'Delete Chat Room',
      message: `Permanently delete the room "${rm?.name || 'this room'}"? All message history and shared files inside will be wiped. This cannot be undone.`,
      confirmLabel: 'Delete Room',
      variant: 'danger',
      onConfirm: async () => {
        setActionLoading(`room-${id}`);
        try {
          await adminAPI.deleteRoom(id);
          setRoomsList((prev) => prev.filter((r) => r.id !== id));
          // Refetch stats to keep metrics accurate
          const statsRes = await adminAPI.getStats();
          setStats(statsRes.data);
        } catch (err) {
          console.error('Error deleting room:', err);
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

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

  const handleCancelOrder = (orderId: number) => {
    askConfirm({
      title: 'Cancel Order',
      message: 'Are you sure you want to cancel this order? This action cannot be undone.',
      confirmLabel: 'Cancel Order',
      variant: 'warning',
      onConfirm: async () => {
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
        } finally {
          setActionLoading(null);
        }
      },
    });
  };

  // Helper to generate SVG path for charts
  const getSvgPathData = (data: { val: number }[], width: number, height: number, maxVal: number) => {
    if (data.length === 0) return '';
    const xStep = width / (data.length - 1);
    const scale = maxVal > 0 ? (height - 20) / maxVal : 0;

    return data
      .map((item, idx) => {
        const x = idx * xStep;
        const y = height - 10 - item.val * scale;
        return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
      })
      .join(' ');
  };

  const getSvgAreaPathData = (data: { val: number }[], width: number, height: number, maxVal: number) => {
    const linePath = getSvgPathData(data, width, height, maxVal);
    if (!linePath) return '';
    return `${linePath} L ${width} ${height} L 0 ${height} Z`;
  };

  const chartWidth = 500;
  const chartHeight = 150;

  // Prepare chart points
  const messagePoints = stats?.chartsData.map((d) => ({ val: d.messages })) || [];
  const userPoints = stats?.chartsData.map((d) => ({ val: d.users })) || [];
  const maxMessageCount = Math.max(...messagePoints.map((p) => p.val), 5);
  const maxUserCount = Math.max(...userPoints.map((p) => p.val), 5);

  return (
    <>
    <ConfirmDialog {...confirmState} />
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 custom-scrollbar bg-darkBg text-white select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all text-gray-400 hover:text-white"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
              <Shield className="text-accentTeal" size={24} />
              Administrator Control Panel
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">Manage platform configurations and review telemetry</p>
          </div>
        </div>
      </div>

      {loading ? (
        // Skeleton loader
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-white/5 border border-white/10 rounded-2xl animate-pulse" />
            ))}
          </div>
          <div className="h-60 bg-white/5 border border-white/10 rounded-2xl animate-pulse" />
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Users card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-lg">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Users</span>
                <h3 className="text-2xl font-bold mt-1">{stats?.totalUsers}</h3>
              </div>
              <div className="p-3 bg-blue-500/10 text-blue-400 rounded-2xl">
                <Users size={24} />
              </div>
            </div>

            {/* Online users card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-lg">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Online Users</span>
                <h3 className="text-2xl font-bold mt-1 text-accentTeal">{stats?.onlineUsersCount}</h3>
              </div>
              <div className="p-3 bg-accentTeal/10 text-accentTeal rounded-2xl animate-pulse">
                <Activity size={24} />
              </div>
            </div>

            {/* Rooms card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-lg">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Rooms / Channels</span>
                <h3 className="text-2xl font-bold mt-1">{stats?.totalRooms}</h3>
              </div>
              <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-2xl">
                <MessageSquare size={24} />
              </div>
            </div>

            {/* Messages card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-lg">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Messages Sent</span>
                <h3 className="text-2xl font-bold mt-1">{stats?.totalMessages}</h3>
              </div>
              <div className="p-3 bg-purple-500/10 text-purple-400 rounded-2xl">
                <MessageSquare size={24} />
              </div>
            </div>

            {/* Files card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center justify-between shadow-lg">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Shared Files</span>
                <h3 className="text-2xl font-bold mt-1">{stats?.totalFiles}</h3>
              </div>
              <div className="p-3 bg-amber-500/10 text-amber-400 rounded-2xl">
                <File size={24} />
              </div>
            </div>
          </div>

          {/* Activity Charts (Custom SVG Area Charts) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Messages Chart */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg flex flex-col">
              <h4 className="text-sm font-semibold text-white mb-2">Message Volume (Last 7 Days)</h4>
              <div className="flex-1 min-h-[150px] relative mt-2">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="msgGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00d4aa" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#00d4aa" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((val, idx) => (
                    <line
                      key={idx}
                      x1="0"
                      y1={chartHeight - 10 - val * (chartHeight - 20)}
                      x2={chartWidth}
                      y2={chartHeight - 10 - val * (chartHeight - 20)}
                      stroke="rgba(255,255,255,0.05)"
                      strokeWidth="1"
                    />
                  ))}
                  {/* Area */}
                  <path
                    d={getSvgAreaPathData(messagePoints, chartWidth, chartHeight, maxMessageCount)}
                    fill="url(#msgGrad)"
                  />
                  {/* Line */}
                  <path
                    d={getSvgPathData(messagePoints, chartWidth, chartHeight, maxMessageCount)}
                    fill="none"
                    stroke="#00d4aa"
                    strokeWidth="3"
                  />
                </svg>
              </div>
              <div className="flex justify-between text-[10px] text-gray-500 mt-2">
                {stats?.chartsData.map((d) => (
                  <span key={d.date}>{d.date.substring(5)}</span>
                ))}
              </div>
            </div>

            {/* Registrations Chart */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg flex flex-col">
              <h4 className="text-sm font-semibold text-white mb-2">New Registrations (Last 7 Days)</h4>
              <div className="flex-1 min-h-[150px] relative mt-2">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="userGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((val, idx) => (
                    <line
                      key={idx}
                      x1="0"
                      y1={chartHeight - 10 - val * (chartHeight - 20)}
                      x2={chartWidth}
                      y2={chartHeight - 10 - val * (chartHeight - 20)}
                      stroke="rgba(255,255,255,0.05)"
                      strokeWidth="1"
                    />
                  ))}
                  {/* Area */}
                  <path
                    d={getSvgAreaPathData(userPoints, chartWidth, chartHeight, maxUserCount)}
                    fill="url(#userGrad)"
                  />
                  {/* Line */}
                  <path
                    d={getSvgPathData(userPoints, chartWidth, chartHeight, maxUserCount)}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth="3"
                  />
                </svg>
              </div>
              <div className="flex justify-between text-[10px] text-gray-500 mt-2">
                {stats?.chartsData.map((d) => (
                  <span key={d.date}>{d.date.substring(5)}</span>
                ))}
              </div>
            </div>
          </div>

          {/* User/Room Management Panel */}
          <div className="bg-white/5 border border-white/10 rounded-2xl shadow-lg overflow-hidden flex flex-col">
            {/* Headers Tab */}
            <div className="flex border-b border-white/10 bg-white/5">
              <button
                onClick={() => setActiveSubTab('users')}
                className={`px-6 py-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                  activeSubTab === 'users'
                    ? 'border-accentTeal text-accentTeal bg-accentTeal/5'
                    : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Users size={16} />
                User Administration
              </button>
              <button
                onClick={() => setActiveSubTab('rooms')}
                className={`px-6 py-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                  activeSubTab === 'rooms'
                    ? 'border-accentTeal text-accentTeal bg-accentTeal/5'
                    : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <MessageSquare size={16} />
                Room / Channel Administration
              </button>
              <button
                onClick={() => setActiveSubTab('orders')}
                className={`px-6 py-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                  activeSubTab === 'orders'
                    ? 'border-accentTeal text-accentTeal bg-accentTeal/5'
                    : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <ShoppingCart size={16} />
                Order Administration
              </button>
              <button
                onClick={() => setActiveSubTab('menu')}
                className={`px-6 py-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                  activeSubTab === 'menu'
                    ? 'border-accentTeal text-accentTeal bg-accentTeal/5'
                    : 'border-transparent text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Coffee size={16} />
                Menu Customization
              </button>
            </div>

            {/* Tables Area */}
            <div className="p-6 overflow-x-auto">
              {activeSubTab === 'users' ? (
                /* Users Table */
                <table className="w-full text-sm text-left text-white border-collapse">
                  <thead>
                    <tr className="text-gray-400 border-b border-white/10">
                      <th className="py-3 px-4 font-semibold">User</th>
                      <th className="py-3 px-4 font-semibold">Role</th>
                      <th className="py-3 px-4 font-semibold">Admin Privilege</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {usersList.map((usr) => (
                      <tr key={usr.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            {usr.avatarUrl ? (
                              <img src={usr.avatarUrl} alt="avatar" className="w-9 h-9 rounded-full object-cover" />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center font-bold text-accentTeal text-sm select-none uppercase">
                                {usr.displayName.substring(0, 2)}
                              </div>
                            )}
                            <div>
                              <h5 className="font-semibold">{usr.displayName}</h5>
                              <span className="text-xs text-gray-400">@{usr.username} · {usr.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="relative inline-block">
                            <select
                              value={usr.role || (usr.isAdmin ? 'admin' : 'user')}
                              onChange={(e) => handleUpdateUserRole(usr.id, e.target.value)}
                              disabled={usr.username === 'admin' || actionLoading === `role-${usr.id}`}
                              title={usr.username === 'admin' ? 'Primary admin role cannot be modified' : 'Assign user role'}
                              className={`px-3 py-1.5 text-xs font-bold rounded-xl border appearance-none pr-7 cursor-pointer focus:outline-none transition-all ${
                                (usr.role || (usr.isAdmin ? 'admin' : 'user')) === 'admin'
                                  ? 'bg-accentTeal/10 border-accentTeal/30 text-accentTeal hover:bg-accentTeal/20'
                                  : (usr.role === 'manager')
                                  ? 'bg-purple-500/10 border-purple-500/30 text-purple-400 hover:bg-purple-500/20'
                                  : (usr.role === 'staff')
                                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-400 hover:bg-blue-500/20'
                                  : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                              } ${usr.username === 'admin' ? 'cursor-not-allowed opacity-80' : ''}`}
                            >
                              <option value="user" className="bg-[#0c0c24] text-white">User</option>
                              <option value="staff" className="bg-[#0c0c24] text-white">Staff</option>
                              <option value="manager" className="bg-[#0c0c24] text-white">Manager</option>
                              <option value="admin" className="bg-[#0c0c24] text-white">Admin</option>
                            </select>
                            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-60 text-current" />
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <button
                            onClick={() => handleToggleAdminRole(usr)}
                            disabled={usr.username === 'admin' || actionLoading === `role-${usr.id}`}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                              usr.isAdmin || usr.role === 'admin'
                                ? 'bg-accentTeal/20 border border-accentTeal/40 text-accentTeal hover:bg-accentTeal/30'
                                : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                            } ${usr.username === 'admin' ? 'cursor-not-allowed opacity-75' : ''}`}
                          >
                            <Shield size={14} className={usr.isAdmin || usr.role === 'admin' ? 'text-accentTeal' : 'text-gray-500'} />
                            <span>{usr.isAdmin || usr.role === 'admin' ? 'Admin Assigned' : 'Assign Admin'}</span>
                          </button>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() => handleDeleteUser(usr.id)}
                            disabled={usr.isAdmin || usr.username === 'admin' || actionLoading === `user-${usr.id}`}
                            title={usr.username === 'admin' ? 'Cannot delete primary admin account' : 'Delete User'}
                            className={`p-2 rounded-xl transition-all ${
                              usr.isAdmin || usr.username === 'admin'
                                ? 'text-gray-600 cursor-not-allowed'
                                : 'text-red-400 hover:text-red-300 hover:bg-red-500/10'
                            }`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : activeSubTab === 'rooms' ? (
                /* Rooms Table */
                <table className="w-full text-sm text-left text-white border-collapse">
                  <thead>
                    <tr className="text-gray-400 border-b border-white/10">
                      <th className="py-3 px-4 font-semibold">Room Name</th>
                      <th className="py-3 px-4 font-semibold">Type</th>
                      <th className="py-3 px-4 font-semibold">Created By</th>
                      <th className="py-3 px-4 font-semibold">Created At</th>
                      <th className="py-3 px-4 font-semibold">Members</th>
                      <th className="py-3 px-4 font-semibold">Message Count</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {roomsList.map((rm) => (
                      <tr key={rm.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-4 px-4 font-semibold">{rm.name}</td>
                        <td className="py-4 px-4 text-xs">
                          {rm.isGroup ? (
                            <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg uppercase font-bold text-[9px]">
                              Group
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg uppercase font-bold text-[9px]">
                              Direct
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-gray-400">
                          @{rm.creatorUsername || 'System'}
                        </td>
                        <td className="py-4 px-4 text-xs text-gray-400">
                          {new Date(rm.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-4 px-4 font-semibold text-gray-300">
                          {rm.memberCount}
                        </td>
                        <td className="py-4 px-4 font-semibold text-gray-300">
                          {rm.messageCount}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() => handleDeleteRoom(rm.id)}
                            disabled={actionLoading === `room-${rm.id}`}
                            title="Delete Room"
                            className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : activeSubTab === 'orders' ? (
                /* Orders Panel */
                <div className="space-y-3">
                  {/* Status summary bar */}
                  <div className="flex flex-wrap gap-3 mb-4">
                    {(['pending','preparing','ready','delivered','cancelled'] as const).map((s) => {
                      const colors: Record<string, string> = {
                        pending:   'bg-amber-500/10 border-amber-500/20 text-amber-400',
                        preparing: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
                        ready:     'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
                        delivered: 'bg-gray-500/10 border-gray-500/20 text-gray-400',
                        cancelled: 'bg-red-500/10 border-red-500/20 text-red-400',
                      };
                      const count = ordersList.filter((o) => o.status === s).length;
                      return (
                        <div key={s} className={`px-3 py-1.5 rounded-xl border text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${colors[s]}`}>
                          <span>{s}</span>
                          <span className="bg-white/10 rounded-full px-1.5 py-0.5 text-[10px]">{count}</span>
                        </div>
                      );
                    })}
                    <div className="ml-auto text-xs text-gray-500 flex items-center">
                      {ordersList.length} total orders
                    </div>
                  </div>

                  {ordersList.length === 0 ? (
                    <div className="text-center py-16 text-gray-500">
                      <ShoppingCart size={40} className="mx-auto mb-3 opacity-30" />
                      <p className="text-sm">No orders placed yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {ordersList.map((order) => {
                        const statusConfig: Record<string, { cls: string; label: string }> = {
                          pending:   { cls: 'bg-amber-500/10 border-amber-500/20 text-amber-400',        label: '🕐 Pending' },
                          preparing: { cls: 'bg-blue-500/10 border-blue-500/20 text-blue-400',           label: '👨‍🍳 Preparing' },
                          ready:     { cls: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',  label: '✅ Ready' },
                          delivered: { cls: 'bg-gray-500/10 border-gray-500/20 text-gray-400',           label: '📦 Delivered' },
                          cancelled: { cls: 'bg-red-500/10 border-red-500/20 text-red-400',              label: '❌ Cancelled' },
                        };
                        const sc = statusConfig[order.status] || statusConfig.pending;
                        const isExpanded = expandedOrderId === order.id;

                        return (
                          <div key={order.id} className="bg-white/[0.03] border border-white/10 rounded-2xl overflow-hidden transition-all">
                            {/* Collapsible header row */}
                            <button
                              onClick={() => handleToggleExpandOrder(order.id)}
                              className="w-full flex items-center gap-4 px-5 py-4 hover:bg-white/[0.04] transition-colors text-left"
                            >
                              {/* Order ID badge */}
                              <div className="w-10 h-10 rounded-xl bg-accentTeal/10 border border-accentTeal/20 flex items-center justify-center flex-shrink-0">
                                <span className="text-accentTeal font-bold text-xs">#{order.id}</span>
                              </div>

                              {/* Customer + time */}
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-white text-sm truncate">{order.customerName}</p>
                                <p className="text-xs text-gray-500 mt-0.5">
                                  {new Date(order.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                  {(order as any).username && (
                                    <span className="ml-2 text-gray-600">· @{(order as any).username}</span>
                                  )}
                                </p>
                              </div>

                              {/* Grand total */}
                              <p className="font-extrabold text-accentTeal text-base flex-shrink-0">₱{order.total.toFixed(2)}</p>

                              {/* Status badge */}
                              <span className={`px-3 py-1 rounded-xl border text-[11px] font-bold uppercase tracking-wide flex-shrink-0 ${sc.cls}`}>
                                {sc.label}
                              </span>

                              {/* Expand chevron */}
                              <div className="text-gray-500 flex-shrink-0">
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </div>
                            </button>

                            {/* Expanded details panel */}
                            {isExpanded && (
                              <div className="border-t border-white/10 px-5 py-5 space-y-5 bg-white/[0.02]">
                                {detailsLoading ? (
                                  <div className="text-center py-8 text-gray-500 text-sm animate-pulse">
                                    Loading order details…
                                  </div>
                                ) : expandedOrderDetails ? (
                                  <>
                                    {/* Item breakdown */}
                                    <div>
                                      <h6 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                                        Order Items ({expandedOrderDetails.items.length})
                                      </h6>
                                      <div className="space-y-2">
                                        {expandedOrderDetails.items.map((item) => {
                                          const addons = typeof item.addons === 'string'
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
                                                  <p className="text-sm font-extrabold text-accentTeal flex-shrink-0">
                                                    ₱{Number(item.subtotal).toFixed(2)}
                                                  </p>
                                                </div>
                                                <div className="flex flex-wrap gap-1.5 mt-2">
                                                  <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">×{item.quantity}</span>
                                                  {item.size && <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">{item.size}</span>}
                                                  {item.sugarLevel && <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">🍬 Sugar {item.sugarLevel}</span>}
                                                  {item.iceLevel && <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-gray-400">🧊 {item.iceLevel}</span>}
                                                  {addons.map((a: any, i: number) => (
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

                                    {/* Notes */}
                                    {expandedOrderDetails.notes && (
                                      <div>
                                        <h6 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">Customer Notes</h6>
                                        <p className="text-sm text-gray-300 bg-white/5 border border-white/10 rounded-xl px-4 py-3 italic">
                                          "{expandedOrderDetails.notes}"
                                        </p>
                                      </div>
                                    )}

                                    {/* Admin Notes */}
                                    {expandedOrderDetails.adminNote && (
                                      <div>
                                        <h6 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">Admin Notes</h6>
                                        <p className="text-sm text-accentTeal bg-accentTeal/5 border border-accentTeal/20 rounded-xl px-4 py-3 italic">
                                          "{expandedOrderDetails.adminNote}"
                                        </p>
                                      </div>
                                    )}

                                    {/* Total row */}
                                    <div className="flex items-center justify-between border-t border-white/10 pt-3">
                                      <span className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Order Total</span>
                                      <span className="text-2xl font-extrabold text-accentTeal">₱{expandedOrderDetails.total.toFixed(2)}</span>
                                    </div>

                                    {/* Status management controls */}
                                    {expandedOrderDetails.status !== 'cancelled' && (
                                      <div className="space-y-4 border-t border-white/10 pt-4">
                                        <div>
                                          <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500 block mb-2">
                                            Add/Edit Admin Note (Sent to customer)
                                          </label>
                                          <textarea
                                            value={statusNote}
                                            onChange={(e) => setStatusNote(e.target.value)}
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
                                          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mr-1">
                                            Update Status:
                                          </span>
                                          {(['pending','preparing','ready','delivered'] as const).map((s) => {
                                            const isActive = expandedOrderDetails.status === s;
                                            const btnCls: Record<string, string> = {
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
                                                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold capitalize transition-all disabled:cursor-not-allowed ${btnCls[s]}`}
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
              ) : null}

              {activeSubTab === 'menu' && (
                <div className="flex flex-col h-full min-h-[500px]">
                  {menuLoading ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="w-8 h-8 border-2 border-accentTeal/30 border-t-accentTeal rounded-full animate-spin" />
                    </div>
                  ) : (
                    <div className="flex h-full">
                      {/* Shop Sidebar */}
                      <div className="w-44 flex-shrink-0 border-r border-white/5 flex flex-col gap-1 p-3 overflow-y-auto custom-scrollbar">
                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mb-2 px-1">Shops</p>
                        {menuShops.map((shop) => (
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
                        
                        {/* Add Shop button */}
                        <button
                          onClick={() => {
                            setEditingShop({});
                            setShopName('');
                            setShopSlug('');
                            setShopLogoEmoji('☕');
                            setShopBrandColor('#FF6B35');
                          }}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 mt-2 border border-dashed border-accentTeal/40 hover:border-accentTeal hover:bg-accentTeal/5 text-accentTeal rounded-xl text-xs font-semibold transition-all w-full"
                        >
                          <span>+ Add Shop</span>
                        </button>
                        


                        {/* Divider & Customizations Button */}
                        <div className="border-t border-white/5 my-2 pt-2" />
                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mb-1 px-1">Settings</p>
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
                      <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
                        {activeMenuShopId === -1 && (
                          <div className="space-y-8 animate-in duration-200">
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
                              {/* 1. SIZES MANAGER */}
                              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                  <h5 className="text-xs font-bold text-white uppercase tracking-wider">Sizes</h5>
                                  <button
                                    onClick={() => {
                                      setEditingSize({});
                                      setSizeName('');
                                      setSizePrice('0');
                                    }}
                                    className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-955 text-[10px] font-bold rounded-lg uppercase tracking-wider"
                                  >
                                    + Add Size
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                                  {sizes.map((s: any) => (
                                    <div key={s.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                      <div>
                                        <p className="font-bold text-white">{s.name}</p>
                                        <p className="text-gray-500 mt-0.5 text-[10px]">Adjustment: +₱{parseFloat(s.priceAdjustment).toFixed(2)}</p>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={() => {
                                            setEditingSize(s);
                                            setSizeName(s.name);
                                            setSizePrice(s.priceAdjustment.toString());
                                          }}
                                          className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                                        >
                                          <Edit3 size={12} />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteSize(s.id)}
                                          className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                  {sizes.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No sizes configured.</p>}
                                </div>
                              </div>

                              {/* 2. ADDONS MANAGER */}
                              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                  <h5 className="text-xs font-bold text-white uppercase tracking-wider">Addons / Toppings</h5>
                                  <button
                                    onClick={() => {
                                      setEditingAddon({});
                                      setAddonName('');
                                      setAddonPrice('0');
                                      setAddonEmoji('🫧');
                                    }}
                                    className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-955 text-[10px] font-bold rounded-lg uppercase tracking-wider"
                                  >
                                    + Add Addon
                                  </button>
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
                                        <button
                                          onClick={() => {
                                            setEditingAddon(a);
                                            setAddonName(a.name);
                                            setAddonPrice(a.price.toString());
                                            setAddonEmoji(a.emoji);
                                          }}
                                          className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                                        >
                                          <Edit3 size={12} />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteAddon(a.id)}
                                          className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                  {addons.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No addons configured.</p>}
                                </div>
                              </div>

                              {/* 3. SUGAR LEVELS MANAGER */}
                              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                  <h5 className="text-xs font-bold text-white uppercase tracking-wider">Sugar Levels</h5>
                                  <button
                                    onClick={() => {
                                      setEditingSugar({});
                                      setSugarName('');
                                    }}
                                    className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-955 text-[10px] font-bold rounded-lg uppercase tracking-wider"
                                  >
                                    + Add Sugar
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                                  {sugarLevels.map((s: any) => (
                                    <div key={s.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                      <p className="font-bold text-white">{s.name}</p>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={() => {
                                            setEditingSugar(s);
                                            setSugarName(s.name);
                                          }}
                                          className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                                        >
                                          <Edit3 size={12} />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteSugar(s.id)}
                                          className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                  {sugarLevels.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No sugar levels configured.</p>}
                                </div>
                              </div>

                              {/* 4. ICE LEVELS MANAGER */}
                              <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                  <h5 className="text-xs font-bold text-white uppercase tracking-wider">Ice Levels</h5>
                                  <button
                                    onClick={() => {
                                      setEditingIce({});
                                      setIceName('');
                                    }}
                                    className="px-2.5 py-1 bg-accentTeal hover:bg-emerald-400 text-slate-955 text-[10px] font-bold rounded-lg uppercase tracking-wider"
                                  >
                                    + Add Ice
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                                  {iceLevels.map((i: any) => (
                                    <div key={i.id} className="flex items-center justify-between bg-white/[0.03] border border-white/5 rounded-xl p-3 text-xs">
                                      <p className="font-bold text-white">{i.name}</p>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={() => {
                                            setEditingIce(i);
                                            setIceName(i.name);
                                          }}
                                          className="p-1.5 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-lg transition-colors"
                                        >
                                          <Edit3 size={12} />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteIce(i.id)}
                                          className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-colors"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                  {iceLevels.length === 0 && <p className="text-center py-6 text-xs text-gray-600">No ice levels configured.</p>}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {menuShops.filter(s => s.id === activeMenuShopId).map((shop) => (
                          <div key={shop.id} className="space-y-6">

                            {/* Shop Banner / Header Image */}
                            <div
                              className={`relative rounded-2xl overflow-hidden border-2 transition-all ${
                                shopImageDraggingId === shop.id
                                  ? 'border-accentTeal border-dashed scale-[1.01]'
                                  : 'border-white/10 border-dashed hover:border-accentTeal/40'
                              }`}
                              onDragOver={(e) => { e.preventDefault(); setShopImageDraggingId(shop.id); }}
                              onDragLeave={() => setShopImageDraggingId(null)}
                              onDrop={(e) => {
                                e.preventDefault();
                                const file = e.dataTransfer.files[0];
                                if (file && file.type.startsWith('image/')) handleShopImageUpload(shop.id, file);
                                else setShopImageDraggingId(null);
                              }}
                            >
                              {/* Banner Preview */}
                              <div className="h-32 flex items-center justify-center relative"
                                style={{ background: `linear-gradient(135deg, ${shop.brandColor}22, ${shop.brandColor}08)` }}
                              >
                                {toImageUrl(shop.imageKey) ? (
                                  <img
                                    src={toImageUrl(shop.imageKey)!}
                                    alt={shop.name}
                                    className="absolute inset-0 w-full h-full object-cover"
                                  />
                                ) : null}
                                <div className={`relative z-10 flex flex-col items-center gap-1 ${
                                  toImageUrl(shop.imageKey) ? 'bg-black/40 backdrop-blur-sm rounded-xl px-4 py-2' : ''
                                }`}>
                                  <span className="text-4xl">{shop.logoEmoji}</span>
                                  <p className="text-sm font-bold text-white">{shop.name}</p>
                                  <div className="flex items-center gap-1.5 mt-1 select-none">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingShop(shop);
                                        setShopName(shop.name);
                                        setShopSlug(shop.slug);
                                        setShopLogoEmoji(shop.logoEmoji);
                                        setShopBrandColor(shop.brandColor);
                                      }}
                                      className="p-1 px-2 bg-white/10 hover:bg-white/20 rounded text-[9px] font-bold text-white flex items-center gap-1 transition-all"
                                      title="Edit Shop Details"
                                    >
                                      <Edit3 size={10} /> Edit Details
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteShop(shop.id);
                                      }}
                                      className="p-1 px-2 bg-red-500/20 hover:bg-red-500/40 rounded text-[9px] font-bold text-red-300 flex items-center gap-1 transition-all"
                                      title="Delete Shop"
                                    >
                                      <Trash2 size={10} /> Delete Shop
                                    </button>
                                  </div>
                                </div>

                                {/* Upload Overlay */}
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity bg-black/50 backdrop-blur-sm">
                                  <div className="flex flex-col items-center gap-2">
                                    {shopUploadingId === shop.id ? (
                                      <div className="w-6 h-6 border-2 border-accentTeal/30 border-t-accentTeal rounded-full animate-spin" />
                                    ) : (
                                      <>
                                        <Upload className="text-accentTeal" size={24} />
                                        <p className="text-xs text-white font-semibold">Drag & drop or</p>
                                        <button
                                          onClick={() => shopFileInputRefs.current[shop.id]?.click()}
                                          className="px-3 py-1.5 bg-accentTeal text-slate-950 rounded-lg text-xs font-bold"
                                        >
                                          Browse Image
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <input
                                type="file" accept="image/*" className="hidden"
                                ref={(el) => { shopFileInputRefs.current[shop.id] = el; }}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleShopImageUpload(shop.id, file);
                                }}
                              />

                              {/* Caption */}
                              <div className="px-4 py-2 bg-black/20 flex items-center gap-2">
                                <FileImage size={12} className="text-gray-400" />
                                <p className="text-[10px] text-gray-400">
                                  {toImageUrl(shop.imageKey) ? 'Shop banner uploaded — hover above to replace' : 'No banner — hover image area to upload'}
                                </p>
                              </div>
                            </div>

                            {/* Categories Section Header with Add Category button */}
                            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 pt-1">
                              <div className="flex items-center gap-2">
                                <Store className="text-accentTeal" size={16} />
                                <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">Shop Categories</h4>
                              </div>
                              <button
                                onClick={() => {
                                  setEditingCategory({ shopId: shop.id });
                                  setCategoryName('');
                                  setCategorySortOrder(shop.categories?.length || 0);
                                }}
                                className="px-3 py-1.5 bg-accentTeal hover:bg-emerald-400 text-slate-950 text-[11px] font-bold rounded-xl transition-all uppercase tracking-wider flex items-center gap-1"
                              >
                                <span>+ Add Category</span>
                              </button>
                            </div>

                            {/* Menu Items by Category */}
                            {shop.categories?.map((cat: any) => (
                              <div key={cat.id} className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-1 h-4 rounded-full" style={{ backgroundColor: shop.brandColor }} />
                                  <h5 className="text-xs font-bold text-white/80 uppercase tracking-wider">{cat.name}</h5>
                                  <span className="text-[10px] text-gray-500 font-mono">({cat.items?.length ?? 0} items)</span>
                                  <div className="flex items-center gap-1 ml-2">
                                    <button
                                      onClick={() => {
                                        setEditingCategory(cat);
                                        setCategoryName(cat.name);
                                        setCategorySortOrder(cat.sortOrder || 0);
                                      }}
                                      className="p-1 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded transition-all"
                                      title="Edit Category Name"
                                    >
                                      <Edit3 size={10} />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCategory(cat.id)}
                                      className="p-1 text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 rounded transition-all"
                                      title="Delete Category"
                                    >
                                      <Trash2 size={10} />
                                    </button>
                                  </div>
                                </div>

                                 {/* Add New Item Button */}
                                 <div className="flex items-center gap-2 mb-2">
                                   <button
                                     onClick={() => {
                                       const placeholder: any = {
                                         id: undefined,
                                         categoryId: cat.id,
                                         name: '',
                                         price: 0,
                                         description: '',
                                         emoji: '🧋',
                                         isAvailable: true,
                                         imageKey: null,
                                         allowSize: true,
                                         allowSugar: true,
                                         allowIce: true,
                                         allowAddons: true,
                                       };
                                       setEditingItem(placeholder);
                                       setEditingName('');
                                       setEditingPrice('0');
                                       setEditingDescription('');
                                       setEditingEmoji('🧋');
                                       setEditingAvailable(true);
                                       setItemUploadFile(null);
                                     }}
                                     className="px-3 py-1.5 rounded-lg bg-accentTeal hover:bg-accentTeal/80 text-white text-sm font-semibold transition-all"
                                   >
                                     + Add New Item
                                   </button>
                                 </div>
                                 <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                                  {cat.items?.map((item: any) => {
                                    const imgUrl = toImageUrl(item.imageKey);
                                    return (
                                      <div
                                        key={item.id}
                                        className="group bg-white/[0.02] border border-white/5 rounded-xl overflow-hidden hover:border-white/10 hover:bg-white/[0.04] transition-all cursor-pointer"
                                        onClick={() => openItemEditor(item)}
                                      >
                                        {/* Item Image */}
                                        <div
                                          className="relative aspect-video flex items-center justify-center overflow-hidden"
                                          style={{ background: `linear-gradient(135deg, ${shop.brandColor}18, ${shop.brandColor}06)` }}
                                        >
                                          {imgUrl ? (
                                            <img src={imgUrl} alt={item.name} className="w-full h-full object-cover" />
                                          ) : (
                                            <span className="text-4xl">{item.emoji}</span>
                                          )}
                                          {/* Hover edit overlay */}
                                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                            <Edit3 size={16} className="text-white" />
                                            <span className="text-xs text-white font-semibold">Edit Item</span>
                                          </div>
                                          {/* Availability badge */}
                                          {!item.isAvailable && (
                                            <div className="absolute top-1.5 left-1.5">
                                              <span className="text-[9px] bg-red-500/90 text-white font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wide">Unavailable</span>
                                            </div>
                                          )}
                                          {/* Has image indicator */}
                                          {imgUrl && (
                                            <div className="absolute top-1.5 right-1.5">
                                              <span className="text-[9px] bg-accentTeal/90 text-slate-900 font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wide flex items-center gap-1">
                                                <ImageIcon size={8} /> IMG
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                        {/* Item info */}
                                        <div className="p-3">
                                          <p className="text-xs font-bold text-white/90 truncate">{item.name}</p>
                                          <p className="text-[11px] font-mono mt-0.5" style={{ color: shop.brandColor }}>₱{item.price.toFixed(0)}</p>
                                          {item.description && (
                                            <p className="text-[10px] text-gray-500 truncate mt-0.5">{item.description}</p>
                                          )}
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
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          Edit Menu Item Slide-Over Modal
      ═══════════════════════════════════════════════════════════════ */}
      {editingItem && (
        <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-lg bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
            style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 flex-shrink-0">
              <div className="flex items-center gap-2">
                <Coffee size={16} className="text-accentTeal" />
                <h3 className="text-sm font-bold text-white">Edit Menu Item</h3>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-all"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto custom-scrollbar flex-1">
              {/* Image Upload Zone */}
              <div
                className={`relative mx-5 mt-5 rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                  itemImageDragging
                    ? 'border-accentTeal border-dashed scale-[1.01]'
                    : 'border-white/10 border-dashed hover:border-accentTeal/40'
                }`}
                onDragOver={(e) => { e.preventDefault(); setItemImageDragging(true); }}
                onDragLeave={() => setItemImageDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setItemImageDragging(false);
                  const file = e.dataTransfer.files[0];
                  if (file && file.type.startsWith('image/')) setItemUploadFile(file);
                }}
                onClick={() => itemFileInputRef.current?.click()}
              >
                {/* Preview */}
                <div className="h-44 flex items-center justify-center relative bg-white/[0.02]">
                  {itemUploadFile ? (
                    <img
                      src={URL.createObjectURL(itemUploadFile)}
                      className="absolute inset-0 w-full h-full object-cover"
                      alt="preview"
                    />
                  ) : toImageUrl(editingItem.imageKey) ? (
                    <img
                      src={toImageUrl(editingItem.imageKey)!}
                      className="absolute inset-0 w-full h-full object-cover"
                      alt={editingItem.name}
                    />
                  ) : (
                    <span className="text-6xl">{editingEmoji}</span>
                  )}
                  {/* Drag overlay */}
                  <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 transition-opacity ${
                    itemImageDragging ? 'opacity-100 bg-accentTeal/20' : 'opacity-0 hover:opacity-100 bg-black/50'
                  } backdrop-blur-[2px]`}>
                    <Upload size={28} className="text-accentTeal" />
                    <p className="text-xs text-white font-semibold">Drop image here</p>
                    <p className="text-[10px] text-gray-300">or click to browse</p>
                  </div>
                </div>
                <input
                  type="file" accept="image/*" className="hidden"
                  ref={itemFileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setItemUploadFile(file);
                  }}
                />
                {/* Caption strip */}
                <div className="px-4 py-2 bg-black/20 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <FileImage size={11} className="text-gray-400" />
                    <p className="text-[10px] text-gray-400">
                      {itemUploadFile
                        ? `New image: ${itemUploadFile.name}`
                        : toImageUrl(editingItem.imageKey)
                        ? 'Current image — click/drag to replace'
                        : 'No image — click or drag to upload'}
                    </p>
                  </div>
                  {itemUploadFile && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setItemUploadFile(null); }}
                      className="text-[10px] text-red-400 hover:text-red-300 font-semibold"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Form Fields */}
              <div className="px-5 py-4 space-y-4 text-xs">
                {/* Name + Emoji */}
                <div className="grid grid-cols-[1fr_auto] gap-3">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-gray-400 font-semibold">
                      <Tag size={11} /> Item Name
                    </label>
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                    />
                  </div>
                  <div className="space-y-1.5 w-20">
                    <label className="text-gray-400 font-semibold block">Emoji</label>
                    <input
                      type="text"
                      value={editingEmoji}
                      onChange={(e) => setEditingEmoji(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white text-center text-lg focus:outline-none focus:border-accentTeal/50 transition-all font-mono"
                    />
                  </div>
                </div>

                {/* Price + Availability */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-1.5 text-gray-400 font-semibold">
                      <DollarSign size={11} /> Price (₱)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editingPrice}
                      onChange={(e) => setEditingPrice(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-gray-400 font-semibold block">Availability</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingAvailable(true)}
                        className={`flex-1 py-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                          editingAvailable
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                            : 'bg-white/[0.02] border-white/10 text-gray-500 hover:text-white'
                        }`}
                      >
                        <CheckCircle size={12} /> On
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingAvailable(false)}
                        className={`flex-1 py-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                          !editingAvailable
                            ? 'bg-red-500/20 border-red-500/40 text-red-400'
                            : 'bg-white/[0.02] border-white/10 text-gray-500 hover:text-white'
                        }`}
                      >
                        <XCircle size={12} /> Off
                      </button>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-gray-400 font-semibold block">Description</label>
                  <textarea
                    value={editingDescription}
                    onChange={(e) => setEditingDescription(e.target.value)}
                    rows={2}
                    placeholder="Optional short description shown to customers..."
                    className="w-full px-3 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all resize-none placeholder-gray-600"
                  />
                </div>

                {/* Customizations Allowed */}
                <div className="space-y-2 border-t border-white/5 pt-3">
                  <label className="text-gray-400 font-semibold block mb-1">Customizations Allowed</label>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-300">
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white/[0.02] border border-white/5 rounded-lg hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={editingAllowSize}
                        onChange={(e) => setEditingAllowSize(e.target.checked)}
                        className="rounded border-white/20 bg-transparent text-accentTeal focus:ring-accentTeal"
                      />
                      <span>Allow Sizes</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white/[0.02] border border-white/5 rounded-lg hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={editingAllowSugar}
                        onChange={(e) => setEditingAllowSugar(e.target.checked)}
                        className="rounded border-white/20 bg-transparent text-accentTeal focus:ring-accentTeal"
                      />
                      <span>Allow Sugar Levels</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white/[0.02] border border-white/5 rounded-lg hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={editingAllowIce}
                        onChange={(e) => setEditingAllowIce(e.target.checked)}
                        className="rounded border-white/20 bg-transparent text-accentTeal focus:ring-accentTeal"
                      />
                      <span>Allow Ice Levels</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white/[0.02] border border-white/5 rounded-lg hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={editingAllowAddons}
                        onChange={(e) => setEditingAllowAddons(e.target.checked)}
                        className="rounded border-white/20 bg-transparent text-accentTeal focus:ring-accentTeal"
                      />
                      <span>Allow Addons</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex gap-3 px-5 py-4 border-t border-white/5 flex-shrink-0">
              {editingItem.id && (
                <button
                  type="button"
                  onClick={handleDeleteItem}
                  className="px-4 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 hover:border-red-500/40 rounded-xl text-xs font-bold text-red-400 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Trash2 size={14} /> Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="flex-1 py-2.5 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveItem}
                disabled={savingItem}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  saveItemSuccess
                    ? 'bg-emerald-500 text-white'
                    : 'bg-accentTeal hover:bg-emerald-400 text-slate-950 shadow-neon-teal'
                }`}
              >
                {savingItem ? (
                  <><div className="w-3.5 h-3.5 border-2 border-slate-700/40 border-t-slate-700 rounded-full animate-spin" /> Saving...</>
                ) : saveItemSuccess ? (
                  <><CheckCircle size={14} /> Saved!</>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {editingSize && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in duration-200">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingSize.id ? 'Edit Size' : 'Add Size'}</h3>
              <button onClick={() => setEditingSize(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Size Name</label>
                <input type="text" value={sizeName} onChange={e => setSizeName(e.target.value)} placeholder="e.g. Medium, Large" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Price Adjustment (₱)</label>
                <input type="number" step="0.01" value={sizePrice} onChange={e => setSizePrice(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingSize(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-colors">Cancel</button>
              <button onClick={handleSaveSize} disabled={!sizeName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50 transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}

      {editingAddon && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in duration-200">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingAddon.id ? 'Edit Addon' : 'Add Addon'}</h3>
              <button onClick={() => setEditingAddon(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="space-y-1.5">
                  <label className="text-gray-400 font-semibold">Addon Name</label>
                  <input type="text" value={addonName} onChange={e => setAddonName(e.target.value)} placeholder="e.g. Pearls, Grass Jelly" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
                </div>
                <div className="space-y-1.5 w-16">
                  <label className="text-gray-400 font-semibold block text-center">Emoji</label>
                  <input type="text" value={addonEmoji} onChange={e => setAddonEmoji(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white text-center text-base focus:outline-none focus:border-accentTeal/50 font-mono" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Price (₱)</label>
                <input type="number" step="0.01" value={addonPrice} onChange={e => setAddonPrice(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingAddon(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-colors">Cancel</button>
              <button onClick={handleSaveAddon} disabled={!addonName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50 transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}

      {editingSugar && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in duration-200">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingSugar.id ? 'Edit Sugar Level' : 'Add Sugar Level'}</h3>
              <button onClick={() => setEditingSugar(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Sugar Level Name</label>
                <input type="text" value={sugarName} onChange={e => setSugarName(e.target.value)} placeholder="e.g. 50%, Less Sweet" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingSugar(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-colors">Cancel</button>
              <button onClick={handleSaveSugar} disabled={!sugarName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50 transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}

      {editingIce && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in duration-200">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingIce.id ? 'Edit Ice Level' : 'Add Ice Level'}</h3>
              <button onClick={() => setEditingIce(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Ice Level Name</label>
                <input type="text" value={iceName} onChange={e => setIceName(e.target.value)} placeholder="e.g. Less Ice, Normal Ice" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingIce(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-colors">Cancel</button>
              <button onClick={handleSaveIce} disabled={!iceName.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50 transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}

      {editingShop && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in duration-200">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingShop.id ? 'Edit Shop Details' : 'Add Shop'}</h3>
              <button onClick={() => setEditingShop(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Shop Name</label>
                <input type="text" value={shopName} onChange={e => setShopName(e.target.value)} placeholder="e.g. Starbucks, Boba Shop" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
              {!editingShop.id && (
                <div className="space-y-1.5">
                  <label className="text-gray-400 font-semibold">Slug (Unique URL identifier)</label>
                  <input type="text" value={shopSlug} onChange={e => setShopSlug(e.target.value)} placeholder="e.g. starbucks, boba-shop" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
                </div>
              )}
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="space-y-1.5">
                  <label className="text-gray-400 font-semibold">Brand Color (Hex Code)</label>
                  <input type="text" value={shopBrandColor} onChange={e => setShopBrandColor(e.target.value)} placeholder="e.g. #FF6B35" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
                </div>
                <div className="space-y-1.5 w-16">
                  <label className="text-gray-400 font-semibold block text-center">Emoji</label>
                  <input type="text" value={shopLogoEmoji} onChange={e => setShopLogoEmoji(e.target.value)} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white text-center text-base focus:outline-none focus:border-accentTeal/50 font-mono" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingShop(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-colors">Cancel</button>
              <button onClick={handleSaveShop} disabled={!shopName.trim() || !shopBrandColor.trim()} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50 transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}

      {editingCategory && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in duration-200">
          <div className="w-full max-w-sm bg-[#0c0c23] border border-white/10 rounded-2xl shadow-2xl overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">{editingCategory.id ? 'Edit Category' : 'Add Category'}</h3>
              <button onClick={() => setEditingCategory(null)} className="text-gray-400 hover:text-white transition-colors"><X size={16} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Select Shop</label>
                <select
                  value={editingCategory.shopId || ''}
                  onChange={e => setEditingCategory({ ...editingCategory, shopId: parseInt(e.target.value, 10) })}
                  className="w-full px-3 py-2.5 bg-[#0c0c24] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20"
                  disabled={!!editingCategory.id}
                >
                  <option value="" disabled>Select a Shop</option>
                  {menuShops.map(s => (
                    <option key={s.id} value={s.id}>{s.logoEmoji} {s.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Category Name</label>
                <input type="text" value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="e.g. Milk Tea, Coffee" className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
              <div className="space-y-1.5">
                <label className="text-gray-400 font-semibold">Sort Order</label>
                <input type="number" value={categorySortOrder} onChange={e => setCategorySortOrder(parseInt(e.target.value, 10))} className="w-full px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-white focus:outline-none focus:border-accentTeal/50" />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditingCategory(null)} className="flex-1 py-2 border border-white/10 hover:bg-white/5 rounded-xl text-xs font-semibold text-white transition-colors">Cancel</button>
              <button onClick={handleSaveCategory} disabled={!categoryName.trim() || !editingCategory.shopId} className="flex-1 py-2 bg-accentTeal hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs disabled:opacity-50 transition-colors">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
};

export default AdminDashboard;
