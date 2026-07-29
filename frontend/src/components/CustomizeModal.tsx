import React, { useState } from 'react';
import { useOrder } from '../contexts/OrderContext';
import { MenuItem, MenuShop, MenuAddon, SizeOption, CartItem } from '../types';
import { X, Plus, Minus, ShoppingCart } from 'lucide-react';

interface CustomizeModalProps {
  item: MenuItem;
  shop: MenuShop;
  addons: MenuAddon[];
  sizes: SizeOption[];
  sugarLevels?: { id: number; name: string }[];
  iceLevels?: { id: number; name: string }[];
  onClose: () => void;
  onAddToCart: (cartItem: CartItem) => void;
}

const SUGAR_LEVELS = ['0%', '25%', '50%', '75%', '100%'];
const ICE_LEVELS = ['No Ice', 'Less Ice', 'Normal Ice', 'Extra Ice'];

const CustomizeModal: React.FC<CustomizeModalProps> = ({
  item, shop, addons, sizes, sugarLevels, iceLevels, onClose, onAddToCart,
}) => {
  const actualSugarLevels = sugarLevels && sugarLevels.length > 0
    ? sugarLevels.map(s => s.name)
    : SUGAR_LEVELS;

  const actualIceLevels = iceLevels && iceLevels.length > 0
    ? iceLevels.map(i => i.name)
    : ICE_LEVELS;

  const [size, setSize] = useState(item.allowSize !== false ? 'Medium' : '');
  const [sugarLevel, setSugarLevel] = useState(
    item.allowSugar !== false
      ? (actualSugarLevels[actualSugarLevels.length - 1] || '100%')
      : ''
  );
  const [iceLevel, setIceLevel] = useState(
    item.allowIce !== false
      ? (actualIceLevels.find(i => i.toLowerCase().includes('normal')) || actualIceLevels[0] || 'Normal Ice')
      : ''
  );
  const [selectedAddons, setSelectedAddons] = useState<MenuAddon[]>([]);
  const [quantity, setQuantity] = useState(1);

  const sizeAdjustment = sizes.find(s => s.name === size)?.priceAdjustment || 0;
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + Number(a.price), 0);
  const unitPrice = item.price + sizeAdjustment + addonsTotal;
  const totalPrice = unitPrice * quantity;

  const toggleAddon = (addon: MenuAddon) => {
    setSelectedAddons(prev =>
      prev.find(a => a.id === addon.id)
        ? prev.filter(a => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  const handleAdd = () => {
    const cartItem: CartItem = {
      id: `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItem: item,
      shopName: shop.name,
      shopColor: shop.brandColor,
      quantity,
      size,
      sugarLevel,
      iceLevel,
      addons: selectedAddons,
      unitPrice,
      subtotal: totalPrice,
    };
    onAddToCart(cartItem);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />

      {/* Modal */}
      <div
        className="relative bg-white dark:bg-[#0c0c24] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
        style={{
          animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Header with item preview */}
        <div
          className="relative p-6 pb-4 flex items-center gap-4 border-b border-slate-100 dark:border-white/5"
          style={{
            background: `linear-gradient(185deg, ${shop.brandColor}12, transparent)`,
          }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white bg-slate-100 dark:bg-black/30 rounded-xl transition-all"
          >
            <X size={15} />
          </button>

          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm"
            style={{
              background: `linear-gradient(135deg, ${shop.brandColor}20, ${shop.brandColor}05)`,
              border: `1px solid ${shop.brandColor}25`,
            }}
          >
            <span className="text-4xl filter drop-shadow-sm">{item.emoji}</span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-white leading-tight">{item.name}</h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-gray-400 mt-0.5">{shop.name}</p>
            {item.description && (
              <p className="text-[10px] text-slate-400 dark:text-gray-500 mt-1 leading-normal max-w-[280px]">
                {item.description}
              </p>
            )}
            <p
              className="text-xl font-extrabold mt-1.5"
              style={{ color: shop.brandColor }}
            >
              ₱{item.price.toFixed(0)}
            </p>
          </div>
        </div>

        {/* Scrollable customization options */}
        <div className="overflow-y-auto max-h-[50vh] custom-scrollbar px-6 py-5 space-y-6">
          {/* Size Selection */}
          {item.allowSize !== false && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider">Size</h3>
              <div className="grid grid-cols-3 gap-2">
                {sizes.map(s => {
                  const isSelected = size === s.name;
                  return (
                    <button
                      key={s.name}
                      onClick={() => setSize(s.name)}
                      className={`py-3 px-3 rounded-2xl text-xs font-semibold transition-all border ${
                        isSelected
                          ? 'text-white'
                          : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 text-slate-600 dark:text-gray-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-800 dark:hover:text-white'
                      }`}
                      style={
                        isSelected
                          ? {
                              background: `${shop.brandColor}18`,
                              borderColor: `${shop.brandColor}40`,
                              color: shop.brandColor,
                              border: `1px solid ${shop.brandColor}40`,
                            }
                          : undefined
                      }
                    >
                      {s.name}
                      {s.priceAdjustment > 0 && (
                        <span className="block text-[9px] opacity-70 mt-0.5">+₱{s.priceAdjustment}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sugar Level */}
          {item.allowSugar !== false && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider">Sugar Level</h3>
              <div className="flex gap-2 flex-wrap">
                {actualSugarLevels.map(level => {
                  const isSelected = sugarLevel === level;
                  return (
                    <button
                      key={level}
                      onClick={() => setSugarLevel(level)}
                      className={`py-2 px-3.5 rounded-xl text-[11px] font-semibold transition-all border ${
                        isSelected
                          ? 'text-white'
                          : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 text-slate-600 dark:text-gray-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-800 dark:hover:text-white'
                      }`}
                      style={
                        isSelected
                          ? {
                              background: `${shop.brandColor}18`,
                              borderColor: `${shop.brandColor}40`,
                              color: shop.brandColor,
                              border: `1px solid ${shop.brandColor}40`,
                            }
                          : undefined
                      }
                    >
                      🍯 {level}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Ice Level */}
          {item.allowIce !== false && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider">Ice Level</h3>
              <div className="flex gap-2 flex-wrap">
                {actualIceLevels.map(level => {
                  const isSelected = iceLevel === level;
                  return (
                    <button
                      key={level}
                      onClick={() => setIceLevel(level)}
                      className={`py-2 px-3.5 rounded-xl text-[11px] font-semibold transition-all border ${
                        isSelected
                          ? 'text-white'
                          : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 text-slate-600 dark:text-gray-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-800 dark:hover:text-white'
                      }`}
                      style={
                        isSelected
                          ? {
                              background: `${shop.brandColor}18`,
                              borderColor: `${shop.brandColor}40`,
                              color: shop.brandColor,
                              border: `1px solid ${shop.brandColor}40`,
                            }
                          : undefined
                      }
                    >
                      🧊 {level}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons */}
          {item.allowAddons !== false && addons.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider">Add-ons</h3>
              <div className="grid grid-cols-2 gap-2">
                {addons.map(addon => {
                  const isSelected = selectedAddons.find(a => a.id === addon.id);
                  return (
                    <button
                      key={addon.id}
                      onClick={() => toggleAddon(addon)}
                      className={`flex items-center gap-2 py-2.5 px-3 rounded-2xl text-[11px] font-semibold transition-all text-left border ${
                        isSelected
                          ? 'text-white'
                          : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 text-slate-600 dark:text-gray-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-800 dark:hover:text-white'
                      }`}
                      style={
                        isSelected
                          ? {
                              background: `${shop.brandColor}15`,
                              borderColor: `${shop.brandColor}30`,
                              color: shop.brandColor,
                              border: `1px solid ${shop.brandColor}30`,
                            }
                          : undefined
                      }
                    >
                      <span className="text-base">{addon.emoji}</span>
                      <span className="flex-1 truncate">{addon.name}</span>
                      <span className="text-[10px] opacity-70">+₱{addon.price}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider">Quantity</h3>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/[0.1] transition-all shadow-sm"
              >
                <Minus size={15} />
              </button>
              <span className="text-xl font-bold text-slate-800 dark:text-white w-10 text-center">{quantity}</span>
              <button
                onClick={() => setQuantity(Math.min(20, quantity + 1))}
                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/[0.1] transition-all shadow-sm"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Footer with Add button */}
        <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-[#080816]/60">
          <button
            onClick={handleAdd}
            className="w-full py-3.5 rounded-2xl font-bold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
            style={{
              background: `linear-gradient(135deg, ${shop.brandColor}, ${shop.brandColor}cc)`,
              color: '#fff',
              boxShadow: `0 8px 24px ${shop.brandColor}35`,
            }}
          >
            <ShoppingCart size={16} />
            Add to Cart — ₱{totalPrice.toFixed(0)}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(30px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
};

export default CustomizeModal;
