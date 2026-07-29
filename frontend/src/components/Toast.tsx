import React, { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ToastContextType {
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Floating Toast Container */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none select-none">
        <AnimatePresence>
          {toasts.map((toast) => {
            let icon = <Info className="text-blue-400" size={18} />;
            let borderColor = 'border-blue-500/30';
            let bgGradient = 'from-blue-500/10 to-blue-500/5';

            if (toast.type === 'success') {
              icon = <CheckCircle className="text-accentTeal" size={18} />;
              borderColor = 'border-accentTeal/30';
              bgGradient = 'from-accentTeal/10 to-accentTeal/5';
            } else if (toast.type === 'error') {
              icon = <AlertCircle className="text-red-400" size={18} />;
              borderColor = 'border-red-500/30';
              bgGradient = 'from-red-500/10 to-red-500/5';
            }

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, x: 50, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 20, scale: 0.95 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className={`pointer-events-auto flex items-center justify-between p-4 bg-gradient-to-r ${bgGradient} backdrop-blur-xl border ${borderColor} rounded-2xl shadow-2xl gap-3`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0">{icon}</div>
                  <p className="text-xs font-semibold text-white leading-tight">{toast.message}</p>
                </div>
                <button
                  onClick={() => removeToast(toast.id)}
                  className="p-1 text-gray-500 hover:text-white rounded-lg transition-all"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
export default ToastProvider;
