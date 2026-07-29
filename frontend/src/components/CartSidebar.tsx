import React from 'react';
import { useOrder } from '../contexts/OrderContext';
import { X, Plus, Minus, Trash2, ShoppingCart, CreditCard } from 'lucide-react';

interface CartSidebarProps {
  onClose: () => void;
  onCheckout: () => void;
}

const CartSidebar: React.FC<CartSidebarProps> = ({ onClose, onCheckout }) => {
  const { cart, cartTotal, cartCount, removeFromCart, updateQuantity, clearCart } = useOrder();

  return (
    <div className="w-80 lg:w-96 border-l border-white/5 bg-[#080816]/80 backdrop-blur-xl flex flex-col h-full flex-shrink-0 animate-slideInRight">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <ShoppingCart className="text-accentTeal" size={18} />
          <h2 className="text-sm font-bold text-white">Your Cart</h2>
          {cartCount > 0 && (
            <span className="px-2 py-0.5 bg-accentTeal/10 text-accentTeal text-[10px] font-bold rounded-full">
              {cartCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {cart.length > 0 && (
            <button
              onClick={clearCart}
              className="p-2 text-gray-500 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10"
              title="Clear Cart"
            >
              <Trash2 size={14} />
            </button>
          )}
          <button
            onClick={onClose}
            className="p-2 text-gray-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 p-4">
            <ShoppingCart className="mb-3 opacity-20" size={48} />
            <p className="text-sm font-semibold">Your cart is empty</p>
            <p className="text-xs mt-1 text-gray-600">Add some delicious items!</p>
          </div>
        ) : (
          cart.map(item => (
            <div
              key={item.id}
              className="bg-white/[0.02] border border-white/5 rounded-xl p-3 hover:bg-white/[0.04] transition-all group"
            >
              <div className="flex gap-3">
                {/* Item Emoji Thumbnail */}
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${item.shopColor}20, ${item.shopColor}08)`,
                    border: `1px solid ${item.shopColor}20`,
                  }}
                >
                  <span className="text-2xl">{item.menuItem.emoji}</span>
                </div>

                {/* Item Details */}
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-white/90 truncate">{item.menuItem.name}</h4>
                  <p className="text-[10px] text-gray-500 mt-0.5 truncate">
                    {[
                      item.size,
                      item.sugarLevel ? `${item.sugarLevel} sugar` : '',
                      item.iceLevel
                    ].filter(Boolean).join(' • ')}
                  </p>
                  {item.addons.length > 0 && (
                    <p className="text-[10px] text-gray-500 truncate">
                      + {item.addons.map(a => a.name).join(', ')}
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    <span
                      className="text-xs font-bold"
                      style={{ color: item.shopColor }}
                    >
                      ₱{item.subtotal.toFixed(0)}
                    </span>

                    {/* Quantity Controls */}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="w-6 h-6 rounded-md bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/[0.1] transition-all"
                      >
                        <Minus size={10} />
                      </button>
                      <span className="text-xs font-bold text-white w-5 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="w-6 h-6 rounded-md bg-white/[0.05] border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-white/[0.1] transition-all"
                      >
                        <Plus size={10} />
                      </button>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="w-6 h-6 rounded-md flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-all ml-1 opacity-0 group-hover:opacity-100"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer with Total and Checkout */}
      {cart.length > 0 && (
        <div className="p-4 border-t border-white/5 bg-[#080816]/60 space-y-3">
          {/* Total */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-400">Total</span>
            <span className="text-xl font-extrabold text-accentTeal">
              ₱{cartTotal.toFixed(2)}
            </span>
          </div>

          {/* Checkout Button */}
          <button
            onClick={onCheckout}
            className="w-full py-3 bg-gradient-to-r from-accentTeal to-emerald-500 text-darkBg font-bold text-sm rounded-xl flex items-center justify-center gap-2 uppercase tracking-wider transition-all hover:shadow-lg hover:shadow-accentTeal/20 active:scale-[0.98]"
            id="checkout-btn"
          >
            <CreditCard size={16} />
            Checkout
          </button>
        </div>
      )}

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slideInRight {
          animation: slideInRight 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};

export default CartSidebar;
