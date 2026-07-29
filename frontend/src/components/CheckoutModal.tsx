import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useOrder } from '../contexts/OrderContext';
import { ordersAPI } from '../services/api';
import { X, ShoppingCart, Check, AlertCircle, Loader2 } from 'lucide-react';

interface CheckoutModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const CheckoutModal: React.FC<CheckoutModalProps> = ({ onClose, onSuccess }) => {
  const { user } = useAuth();
  const { cart, cartTotal, clearCart } = useOrder();

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<{ orderId: number; total: number } | null>(null);

  const handleSubmit = async () => {
    if (!customerName.trim()) {
      setError('Please enter your name');
      return;
    }
    if (cart.length === 0) {
      setError('Your cart is empty');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const orderData = {
        customerName: customerName.trim(),
        notes: notes.trim() || undefined,
        items: cart.map(item => ({
          menuItemId: item.menuItem.id,
          quantity: item.quantity,
          size: item.size,
          sugarLevel: item.sugarLevel,
          iceLevel: item.iceLevel,
          addons: item.addons.map(a => ({ id: a.id, name: a.name, price: a.price })),
        })),
      };

      const response = await ordersAPI.createOrder(orderData);
      setOrderSuccess({
        orderId: response.data.id,
        total: response.data.total,
      });
      clearCart();
    } catch (err: any) {
      console.error('Order failed:', err);
      setError(err.response?.data?.error || 'Failed to place order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Success View
  if (orderSuccess) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
        <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
        <div
          className="relative bg-white dark:bg-[#0c0c24] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-md p-8 text-center shadow-2xl"
          onClick={e => e.stopPropagation()}
          style={{ animation: 'bounce-once 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)' }}
        >
          <div className="w-20 h-20 mx-auto mb-5 rounded-full bg-accentTeal/10 border border-accentTeal/30 flex items-center justify-center animate-bounce shadow-sm">
            <Check className="text-accentTeal" size={36} />
          </div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Order Placed! 🎉</h2>
          <p className="text-slate-500 dark:text-gray-400 text-sm mb-1">
            Order #{orderSuccess.orderId} has been submitted
          </p>
          <p className="text-accentTeal text-3xl font-extrabold mb-6">
            ₱{orderSuccess.total.toFixed(2)}
          </p>
          <p className="text-slate-400 dark:text-gray-500 text-xs mb-6 max-w-xs mx-auto leading-relaxed">
            Your order is being prepared. Check the status in the Orders tab or look out for desktop notifications.
          </p>
          <button
            onClick={() => {
              onSuccess();
              onClose();
            }}
            className="w-full py-3.5 bg-accentTeal/10 hover:bg-accentTeal/20 border border-accentTeal/30 text-accentTeal font-bold text-sm rounded-2xl transition-all uppercase tracking-wider"
          >
            Done
          </button>

          <style>{`
            @keyframes bounce-once {
              0% { transform: scale(0.7); opacity: 0; }
              100% { transform: scale(1); opacity: 1; }
            }
          `}</style>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
      <div
        className="relative bg-white dark:bg-[#0c0c24] border border-slate-200 dark:border-white/10 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
        style={{ animation: 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-2">
            <ShoppingCart className="text-accentTeal" size={18} />
            <h2 className="text-base font-bold text-slate-800 dark:text-white">Checkout</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white bg-slate-100 dark:bg-black/30 rounded-xl transition-all"
          >
            <X size={15} />
          </button>
        </div>

        {/* Order Summary */}
        <div className="overflow-y-auto max-h-[60vh] custom-scrollbar p-5 space-y-5">
          {/* Items List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider">Order Summary</h3>
            <div className="space-y-2">
              {cart.map(item => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 bg-slate-50 dark:bg-white/[0.02] border border-slate-150 dark:border-white/5 rounded-2xl p-3"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${item.shopColor}20, ${item.shopColor}08)`,
                    }}
                  >
                    <span className="text-xl filter drop-shadow-sm">{item.menuItem.emoji}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-white/90 truncate">{item.menuItem.name}</p>
                    <p className="text-[10px] text-slate-500 dark:text-gray-500 truncate mt-0.5">
                      {[item.size, `x${item.quantity}`].filter(Boolean).join(' • ')}
                      {item.addons.length > 0 && ` • ${item.addons.map(a => a.name).join(', ')}`}
                    </p>
                  </div>
                  <span
                    className="text-xs font-extrabold flex-shrink-0"
                    style={{ color: item.shopColor }}
                  >
                    ₱{item.subtotal.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Customer Name */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider block">
              Your Name
            </label>
            <input
              type="text"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              placeholder="Enter your name"
              className="w-full px-4 py-3 text-xs bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl transition-all text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-gray-500 focus:outline-none"
              id="checkout-customer-name"
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 dark:text-white/70 uppercase tracking-wider block">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any special requests (e.g. less sweet, cup label details)..."
              rows={2}
              className="w-full px-4 py-3 text-xs bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl transition-all text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-gray-500 resize-none focus:outline-none"
              id="checkout-notes"
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-550/10 border border-red-500/20 rounded-2xl">
              <AlertCircle className="text-red-400 flex-shrink-0" size={16} />
              <p className="text-red-400 text-xs">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-[#080816]/60 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-gray-400">Total ({cart.length} item{cart.length !== 1 ? 's' : ''})</span>
            <span className="text-2xl font-extrabold text-accentTeal">₱{cartTotal.toFixed(2)}</span>
          </div>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full py-3.5 bg-gradient-to-r from-accentTeal to-emerald-500 text-darkBg font-bold text-xs rounded-2xl flex items-center justify-center gap-2 uppercase tracking-wider transition-all hover:shadow-lg hover:shadow-accentTeal/20 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            id="confirm-order-btn"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                Placing Order...
              </>
            ) : (
              <>
                <Check size={16} />
                Confirm Order
              </>
            )}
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

export default CheckoutModal;
