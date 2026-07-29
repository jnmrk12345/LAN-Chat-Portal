import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useOrder } from '../contexts/OrderContext';
import { ordersAPI } from '../services/api';
import { MenuShop, MenuCategory, MenuItem, MenuAddon, SizeOption, CartItem } from '../types';
import {
  ShoppingCart, X, Plus, Minus, Star, Search, ChevronDown, ChevronRight,
  Trash2, CreditCard, Package, Clock, Check, Coffee, Store,
  Heart, Sparkles, Filter,
} from 'lucide-react';
import CartSidebar from './CartSidebar';
import CustomizeModal from './CustomizeModal';
import CheckoutModal from './CheckoutModal';

interface MenuData {
  shop: MenuShop;
  categories: MenuCategory[];
}

const SUGAR_LEVELS = ['0%', '25%', '50%', '75%', '100%'];
const ICE_LEVELS = ['No Ice', 'Less Ice', 'Normal Ice', 'Extra Ice'];

const OrderFood: React.FC = () => {
  const { user } = useAuth();
  const { cart, cartCount, cartTotal, addToCart, toggleFavorite, isFavorite } = useOrder();

  const [menuData, setMenuData] = useState<MenuData[]>([]);
  const [addons, setAddons] = useState<MenuAddon[]>([]);
  const [sizes, setSizes] = useState<SizeOption[]>([]);
  const [sugarLevels, setSugarLevels] = useState<{ id: number; name: string }[]>([]);
  const [iceLevels, setIceLevels] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI State
  const [selectedShop, setSelectedShop] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCart, setShowCart] = useState(false);
  const [customizeItem, setCustomizeItem] = useState<{ item: MenuItem; shop: MenuShop } | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<number>>(new Set());
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Fetch menu data
  useEffect(() => {
    const fetchMenu = async () => {
      try {
        setLoading(true);
        const [menuRes, addonsRes, sizesRes, sugarRes, iceRes] = await Promise.all([
          ordersAPI.getMenu(),
          ordersAPI.getAddons(),
          ordersAPI.getSizes(),
          ordersAPI.getSugarLevels(),
          ordersAPI.getIceLevels(),
        ]);
        
        // Map backend response structure to frontend MenuData structure
        const mappedMenuData = (menuRes.data.shops || []).map((shop: any) => ({
          shop: {
            id: shop.id,
            name: shop.name,
            slug: shop.slug,
            logoEmoji: shop.logoEmoji,
            brandColor: shop.brandColor,
            imageKey: shop.imageKey,
          },
          categories: shop.categories || [],
        }));

        setMenuData(mappedMenuData);
        setAddons(addonsRes.data);
        // Backend returns { name, adjustment } but SizeOption type uses { name, priceAdjustment }
        setSizes((sizesRes.data || []).map((s: any) => ({
          name: s.name,
          priceAdjustment: s.priceAdjustment ?? s.adjustment ?? 0,
        })));
        setSugarLevels(sugarRes.data || []);
        setIceLevels(iceRes.data || []);
        
        if (mappedMenuData.length > 0) {
          setSelectedShop(mappedMenuData[0].shop.slug);
          // Expand all categories by default
          const allCatIds = new Set<number>();
          mappedMenuData.forEach((md: MenuData) =>
            md.categories.forEach(c => allCatIds.add(c.id))
          );
          setExpandedCategories(allCatIds);
        }
      } catch (err: any) {
        console.error('Failed to load menu:', err);
        setError('Failed to load menu. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  const currentShopData = useMemo(() => {
    return menuData.find(md => md.shop.slug === selectedShop);
  }, [menuData, selectedShop]);

  const filteredCategories = useMemo(() => {
    if (!currentShopData) return [];
    if (!searchQuery.trim()) return currentShopData.categories;
    const q = searchQuery.toLowerCase();
    return currentShopData.categories
      .map(cat => ({
        ...cat,
        items: cat.items.filter(item =>
          item.name.toLowerCase().includes(q)
        ),
      }))
      .filter(cat => cat.items.length > 0);
  }, [currentShopData, searchQuery]);

  const toggleCategory = (catId: number) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const handleAddToCart = (item: MenuItem) => {
    if (!currentShopData) return;
    setCustomizeItem({ item, shop: currentShopData.shop });
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-accentTeal/20 border-t-accentTeal rounded-full animate-spin" />
            <Coffee className="absolute inset-0 m-auto text-accentTeal" size={24} />
          </div>
          <p className="text-gray-400 text-sm animate-pulse">Loading menu...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-8 text-center max-w-md">
          <Package className="mx-auto mb-4 text-red-400" size={48} />
          <p className="text-red-400 font-semibold mb-2">Oops!</p>
          <p className="text-gray-400 text-sm">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-6 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl text-sm font-medium transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden relative">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-white/5 bg-[#080816]/60 backdrop-blur-xl">
        <div className="px-4 lg:px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center">
                <Coffee className="text-amber-400" size={20} />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white">Order Food & Drinks</h1>
                <p className="text-[11px] text-gray-500 font-mono uppercase tracking-wider">
                  {menuData.length} shops available
                </p>
              </div>
            </div>

            {/* Cart Button */}
            <button
              onClick={() => setShowCart(!showCart)}
              className="relative p-3 bg-accentTeal/[0.08] hover:bg-accentTeal/[0.15] border border-accentTeal/20 hover:border-accentTeal/40 rounded-xl transition-all group"
              id="cart-toggle-btn"
            >
              <ShoppingCart className="text-accentTeal group-hover:scale-110 transition-transform" size={20} />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 bg-gradient-to-r from-neonPink to-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 animate-bounce shadow-lg shadow-neonPink/30">
                  {cartCount}
                </span>
              )}
            </button>
          </div>

          {/* Shop Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar" id="shop-tabs">
            {menuData.map(md => (
              <button
                key={md.shop.slug}
                onClick={() => {
                  setSelectedShop(md.shop.slug);
                  setSearchQuery('');
                }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all flex-shrink-0 ${
                  selectedShop === md.shop.slug
                    ? 'text-white shadow-lg'
                    : 'bg-white/[0.03] border border-white/5 text-gray-400 hover:text-white hover:bg-white/[0.06]'
                }`}
                style={
                  selectedShop === md.shop.slug
                    ? {
                        background: `linear-gradient(135deg, ${md.shop.brandColor}30, ${md.shop.brandColor}15)`,
                        borderColor: `${md.shop.brandColor}50`,
                        boxShadow: `0 4px 20px ${md.shop.brandColor}20`,
                        border: `1px solid ${md.shop.brandColor}50`,
                      }
                    : undefined
                }
                id={`shop-tab-${md.shop.slug}`}
              >
                <span className="text-base">{md.shop.logoEmoji}</span>
                {md.shop.name}
              </button>
            ))}
          </div>
        </div>

        {/* Search Bar */}
        <div className="px-4 lg:px-6 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-gray-500" size={16} />
            <input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-white/[0.03] border border-white/5 rounded-xl focus:outline-none focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 transition-all text-white placeholder-gray-500 font-sans"
              id="menu-search-input"
            />
          </div>
        </div>
      </div>

      {/* Main Content Area with Cart */}
      <div className="flex-1 flex overflow-hidden">
        {/* Menu Grid */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto custom-scrollbar p-4 lg:p-6"
        >
          {currentShopData && (
            <div
              className="relative h-40 w-full rounded-2xl overflow-hidden mb-6 border border-white/10 flex items-center justify-center shadow-lg"
              style={{
                background: `linear-gradient(135deg, ${currentShopData.shop.brandColor}30, ${currentShopData.shop.brandColor}08)`,
              }}
            >
              {currentShopData.shop.imageKey ? (
                <img
                  src={
                    currentShopData.shop.imageKey.startsWith('http') || currentShopData.shop.imageKey.startsWith('/uploads') || currentShopData.shop.imageKey.startsWith('uploads')
                      ? (currentShopData.shop.imageKey.startsWith('/') ? currentShopData.shop.imageKey : '/' + currentShopData.shop.imageKey)
                      : `/uploads/${currentShopData.shop.imageKey}`
                  }
                  alt={currentShopData.shop.name}
                  className="absolute inset-0 w-full h-full object-cover animate-fade-in"
                />
              ) : null}
              {/* Overlay with details */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#080816]/95 via-[#080816]/30 to-[#080816]/10" />
              <div className="relative z-10 flex flex-col items-center text-center p-4">
                <span className="text-4xl filter drop-shadow-md mb-2">{currentShopData.shop.logoEmoji}</span>
                <h2 className="text-xl font-bold text-white tracking-wide">{currentShopData.shop.name}</h2>
                <p className="text-xs text-gray-300 mt-1 uppercase tracking-wider font-mono">
                  {currentShopData.categories.reduce((acc, cat) => acc + cat.items.length, 0)} Items available
                </p>
              </div>
            </div>
          )}

          {filteredCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500">
              <Search className="mb-3 opacity-20" size={40} />
              <p className="text-sm font-semibold">No items found</p>
              <p className="text-xs mt-1 text-gray-600">Try a different search term</p>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredCategories.map(category => (
                <div key={category.id} className="space-y-3">
                  {/* Category Header */}
                  <button
                    onClick={() => toggleCategory(category.id)}
                    className="flex items-center gap-2 w-full group"
                    id={`category-${category.id}`}
                  >
                    <div
                      className="w-1 h-5 rounded-full"
                      style={{ backgroundColor: currentShopData?.shop.brandColor || '#00f5c8' }}
                    />
                    <h2 className="text-sm font-bold text-white/90 uppercase tracking-wider">
                      {category.name}
                    </h2>
                    <span className="text-[10px] text-gray-500 font-mono">
                      ({category.items.length})
                    </span>
                    <div className="flex-1" />
                    {expandedCategories.has(category.id) ? (
                      <ChevronDown className="text-gray-500 group-hover:text-white transition-colors" size={16} />
                    ) : (
                      <ChevronRight className="text-gray-500 group-hover:text-white transition-colors" size={16} />
                    )}
                  </button>

                  {/* Items Grid */}
                  {expandedCategories.has(category.id) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {category.items.map(item => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          shopColor={currentShopData?.shop.brandColor || '#00f5c8'}
                          isFav={isFavorite(item.id)}
                          onToggleFav={() => toggleFavorite(item.id)}
                          onAdd={() => handleAddToCart(item)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cart Sidebar */}
        {showCart && (
          <CartSidebar
            onClose={() => setShowCart(false)}
            onCheckout={() => {
              setShowCart(false);
              setShowCheckout(true);
            }}
          />
        )}
      </div>

      {/* Floating Cart Bar (mobile) */}
      {cartCount > 0 && !showCart && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-30">
          <button
            onClick={() => setShowCart(true)}
            className="w-full flex items-center justify-between px-5 py-3.5 rounded-2xl bg-gradient-to-r from-accentTeal/90 to-emerald-500/90 text-darkBg font-bold text-sm shadow-2xl shadow-accentTeal/30 backdrop-blur-lg"
          >
            <div className="flex items-center gap-3">
              <ShoppingCart size={18} />
              <span>{cartCount} item{cartCount > 1 ? 's' : ''}</span>
            </div>
            <span>₱{cartTotal.toFixed(2)}</span>
          </button>
        </div>
      )}

      {/* Customize Modal */}
      {customizeItem && (
        <CustomizeModal
          item={customizeItem.item}
          shop={customizeItem.shop}
          addons={addons}
          sizes={sizes}
          sugarLevels={sugarLevels}
          iceLevels={iceLevels}
          onClose={() => setCustomizeItem(null)}
          onAddToCart={(cartItem) => {
            addToCart(cartItem);
            setCustomizeItem(null);
          }}
        />
      )}

      {/* Checkout Modal */}
      {showCheckout && (
        <CheckoutModal
          onClose={() => setShowCheckout(false)}
          onSuccess={() => {
            setShowCheckout(false);
          }}
        />
      )}
    </div>
  );
};

// ============= Menu Item Card Component =============
interface MenuItemCardProps {
  item: MenuItem;
  shopColor: string;
  isFav: boolean;
  onToggleFav: () => void;
  onAdd: () => void;
}

const MenuItemCard: React.FC<MenuItemCardProps> = ({ item, shopColor, isFav, onToggleFav, onAdd }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [imageError, setImageError] = useState(false);

  return (
    <div
      className={`group relative bg-white/[0.01] dark:bg-white/[0.01] border border-black/5 dark:border-white/5 rounded-2xl overflow-hidden transition-all duration-300 cursor-pointer ${
        isHovered ? 'bg-white/[0.04] dark:bg-white/[0.04] border-black/10 dark:border-white/10 transform -translate-y-1' : ''
      } ${!item.isAvailable ? 'opacity-40 pointer-events-none' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onAdd}
      style={{
        boxShadow: isHovered
          ? `0 12px 30px -10px ${shopColor}35, 0 4px 12px -5px ${shopColor}20`
          : 'none',
      }}
      id={`menu-item-${item.id}`}
    >
      {/* Image Area */}
      <div
        className="relative w-full aspect-square flex items-center justify-center overflow-hidden transition-colors"
        style={{
          background: `linear-gradient(135deg, ${shopColor}10, ${shopColor}05)`,
        }}
      >
        {item.imageKey && !imageError ? (
          <img
            src={
              item.imageKey.startsWith('http') || item.imageKey.startsWith('/uploads') || item.imageKey.startsWith('uploads')
                ? (item.imageKey.startsWith('/') ? item.imageKey : '/' + item.imageKey)
                : `/uploads/${item.imageKey}`
            }
            alt={item.name}
            className={`w-full h-full object-cover transition-transform duration-700 ${
              isHovered ? 'scale-110' : 'scale-100'
            }`}
            onError={() => setImageError(true)}
          />
        ) : (
          <span
            className={`text-5xl filter drop-shadow-sm transition-transform duration-500 ${
              isHovered ? 'scale-115 rotate-6' : 'scale-100'
            }`}
          >
            {item.emoji}
          </span>
        )}

        {/* Brand Tint Overlay on Hover */}
        <div 
          className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-300 pointer-events-none" 
          style={{ backgroundColor: shopColor }}
        />

        {/* Favorite Button */}
        <button
          onClick={e => {
            e.stopPropagation();
            onToggleFav();
          }}
          className={`absolute top-3 right-3 p-2 rounded-xl backdrop-blur-md transition-all duration-300 ${
            isFav
              ? 'bg-neonPink/25 text-neonPink border border-neonPink/30 scale-105'
              : 'bg-black/40 border border-white/10 text-gray-300 opacity-0 group-hover:opacity-100 hover:text-white hover:scale-105'
          }`}
          id={`fav-btn-${item.id}`}
        >
          <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
        </button>

        {/* Unavailable Badge */}
        {!item.isAvailable && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-xs">
            <span className="text-[10px] font-bold text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-1 rounded-full uppercase tracking-widest">
              Sold Out
            </span>
          </div>
        )}
      </div>

      {/* Info details */}
      <div className="p-4 space-y-2">
        <div>
          <h3 className="text-xs font-bold text-slate-800 dark:text-white/90 truncate leading-tight group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
            {item.name}
          </h3>
          {item.description ? (
            <p className="text-[9px] text-slate-500 dark:text-gray-500 truncate mt-1 leading-normal" title={item.description}>
              {item.description}
            </p>
          ) : (
            <div className="h-4" />
          )}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-black/[0.03] dark:border-white/[0.03]">
          <span
            className="text-sm font-extrabold tracking-tight"
            style={{ color: shopColor }}
          >
            ₱{item.price.toFixed(0)}
          </span>
          <button
            onClick={e => {
              e.stopPropagation();
              onAdd();
            }}
            className="p-2 rounded-xl transition-all duration-300 flex items-center justify-center border hover:scale-105"
            style={{
              backgroundColor: isHovered ? shopColor : `${shopColor}10`,
              color: isHovered ? '#ffffff' : shopColor,
              borderColor: isHovered ? shopColor : `${shopColor}20`,
            }}
            id={`add-btn-${item.id}`}
          >
            <Plus size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default OrderFood;
