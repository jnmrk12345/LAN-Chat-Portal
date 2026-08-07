import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider, useSocket } from './contexts/SocketContext';
import { ToastProvider } from './components/Toast';
import Layout from './components/Layout';
import ChatArea from './components/ChatArea';
import CreateRoom from './components/CreateRoom';
import AdminDashboard from './components/AdminDashboard';
import SystemAdminDashboard from './components/SystemAdminDashboard';
import MenuOrderAdminDashboard from './components/MenuOrderAdminDashboard';
import AdminLandingPage from './pages/AdminLandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VideoCall from './components/VideoCall';
import IncomingCall from './components/IncomingCall';
import ConferenceCall from './components/ConferenceCall';
import ConferenceInviteToast from './components/ConferenceInviteToast';
import { OrderProvider } from './contexts/OrderContext';
import OrderFood from './components/OrderFood';
import { ThemeProvider } from './contexts/ThemeContext';
import { MessageNotifProvider } from './components/MessageNotifProvider';
import TerminalPage from './pages/TerminalPage';
import NotificationBridge from './components/NotificationBridge';
import { CheckCircle2, Clock, Package, X, ChefHat, Truck } from 'lucide-react';

// Protected Route Wrapper
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-darkBg text-accentTeal">
        <svg className="animate-spin h-8 w-8" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// Admin Route Wrapper
const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user || !user.isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

// Global overlays for calls
const CallOverlays: React.FC = () => {
  return (
    <>
      <IncomingCall />
      <VideoCall />
      <ConferenceCall />
      <ConferenceInviteToast />
    </>
  );
};

// Status icon helper
const StatusIcon: React.FC<{ status: string }> = ({ status }) => {
  if (status === 'ready') return <CheckCircle2 className="text-emerald-400" size={22} />;
  if (status === 'preparing') return <ChefHat className="text-blue-400" size={22} />;
  if (status === 'delivered') return <Truck className="text-gray-400" size={22} />;
  if (status === 'cancelled') return <X className="text-rose-400" size={22} />;
  return <Clock className="text-amber-400" size={22} />;
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'border-amber-400/40 bg-amber-400/5',
  preparing: 'border-blue-400/40 bg-blue-400/5',
  ready: 'border-emerald-400/40 bg-emerald-400/5',
  delivered: 'border-gray-400/30 bg-gray-400/5',
  cancelled: 'border-rose-400/40 bg-rose-400/5',
};

const STATUS_TEXT_COLORS: Record<string, string> = {
  pending: 'text-amber-400',
  preparing: 'text-blue-400',
  ready: 'text-emerald-400',
  delivered: 'text-gray-400',
  cancelled: 'text-rose-400',
};

// Order Status Overlay — shown when user receives order status update
const OrderStatusOverlay: React.FC = () => {
  const { user } = useAuth();
  const { orderStatusNotification, clearOrderStatusNotification } = useSocket();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (orderStatusNotification) {
      if (user && orderStatusNotification.userId === user.id) {
        setVisible(true);
        const timer = setTimeout(() => {
          setVisible(false);
          setTimeout(clearOrderStatusNotification, 400);
        }, 8000);
        return () => clearTimeout(timer);
      } else {
        clearOrderStatusNotification();
      }
    }
  }, [orderStatusNotification, user]);

  if (!orderStatusNotification || !visible) return null;

  const n = orderStatusNotification;
  const statusClass = STATUS_COLORS[n.status] || STATUS_COLORS.pending;
  const statusTextClass = STATUS_TEXT_COLORS[n.status] || 'text-white';

  // Group items by shop
  const shopGroups: Record<string, typeof n.items> = {};
  (n.items || []).forEach(item => {
    const key = item.shopName || 'Unknown Shop';
    if (!shopGroups[key]) shopGroups[key] = [];
    shopGroups[key]!.push(item);
  });

  const handleClose = () => {
    setVisible(false);
    setTimeout(clearOrderStatusNotification, 400);
  };

  return (
    <div
      className="fixed bottom-6 right-6 z-[9998] transition-all duration-400"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0) scale(1)' : 'translateY(20px) scale(0.95)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <div
        className={`relative w-80 rounded-2xl border shadow-2xl overflow-hidden ${
          statusClass
        }`}
        style={{
          background: 'linear-gradient(135deg, #0c0c24 80%, #12122a)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.6)',
        }}
      >
        {/* Auto-dismiss progress bar */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-accentTeal to-emerald-400"
            style={{ animation: 'shrink 8s linear forwards' }}
          />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <div className="flex items-center gap-2">
            <StatusIcon status={n.status} />
            <div>
              <p className={`text-sm font-bold uppercase tracking-wide ${statusTextClass}`}>
                Order {n.status.charAt(0).toUpperCase() + n.status.slice(1)}
              </p>
              <p className="text-[10px] text-gray-500 font-mono">Order #{n.orderId}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Shops & Items */}
        {Object.keys(shopGroups).length > 0 && (
          <div className="px-4 pb-2 space-y-2 max-h-48 overflow-y-auto">
            {Object.entries(shopGroups).map(([shopName, items]) => (
              <div key={shopName}>
                <p className="text-[10px] font-bold text-white/50 uppercase tracking-wider mb-1">
                  {items?.[0]?.shopEmoji ? `${items[0].shopEmoji} ` : '🏪 '}{shopName}
                </p>
                <div className="space-y-1">
                  {(items || []).map(item => (
                    <div key={item.id} className="flex justify-between items-center text-xs">
                      <span className="text-gray-300 truncate flex-1">
                        {item.emoji ? `${item.emoji} ` : ''}{item.quantity}× {item.itemName}
                        <span className="text-gray-500"> ({item.size})</span>
                        {item.addons && item.addons.length > 0 && (
                          <span className="text-gray-500"> +{item.addons.map((a: any) => a.name).join(', ')}</span>
                        )}
                      </span>
                      <span className="text-gray-400 ml-2 flex-shrink-0">₱{item.subtotal.toFixed(0)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Admin Note if present */}
        {n.adminNote && (
          <div className="px-4 pb-2 pt-1 border-t border-white/5 text-xs">
            <p className="text-[10px] font-bold text-accentTeal uppercase tracking-wider mb-0.5">Admin Note</p>
            <p className="text-gray-300 italic">"{n.adminNote}"</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-white/5">
          <p className="text-[11px] text-gray-500">
            {n.customerName}
          </p>
          {n.total !== undefined && (
            <span className="text-sm font-extrabold text-accentTeal">₱{n.total.toFixed(2)}</span>
          )}
        </div>
      </div>

      <style>{`
        @keyframes shrink {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </div>
  );
};

const SplashScreen: React.FC<{ onFinished: () => void }> = ({ onFinished }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onFinished();
    }, 2000);
    return () => clearTimeout(timer);
  }, [onFinished]);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center select-none overflow-hidden" style={{ background: '#05050f' }}>
      {/* Subtle radial glow */}
      <div
        className="absolute pointer-events-none"
        style={{
          width: '500px', height: '500px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0,245,200,0.07) 0%, transparent 70%)',
        }}
      />

      {/* Logo mark */}
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5"
        style={{
          background: 'linear-gradient(135deg, rgba(0,245,200,0.12), rgba(0,212,255,0.06))',
          border: '1px solid rgba(0,245,200,0.2)',
          boxShadow: '0 0 40px rgba(0,245,200,0.1)',
        }}
      >
        <span className="text-3xl">💬</span>
      </div>

      {/* App name */}
      <h1
        className="text-2xl font-extrabold tracking-widest uppercase mb-1.5"
        style={{
          background: 'linear-gradient(90deg, #00f5c8, #00d4ff)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        LanChat
      </h1>
      <p className="text-gray-600 text-[11px] font-mono uppercase tracking-widest mb-10">
        Connecting your team
      </p>

      {/* Progress bar */}
      <div className="w-36 h-px bg-white/5 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            background: 'linear-gradient(90deg, #00f5c8, #00d4ff)',
            animation: 'lc-splash-progress 2s ease-in-out forwards',
          }}
        />
      </div>

      <style>{`
        @keyframes lc-splash-progress {
          0%   { width: 0%; }
          85%  { width: 100%; }
          100% { width: 100%; }
        }
      `}</style>
    </div>
  );
};

export const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Ensure minimum window size / aspect ratio if possible
    window.resizeTo?.(1200, 800);
  }, []);

  if (showSplash) {
    return <SplashScreen onFinished={() => setShowSplash(false)} />;
  }

  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <SocketProvider>
              <MessageNotifProvider>
                <OrderProvider>
                  {/* Global WebRTC overlays inside the socket context */}
                  <CallOverlays />
                  {/* Global Order Status Notification */}
                  <OrderStatusOverlay />
                  {/* Top-banner message/call notifications */}
                  <NotificationBridge />
                
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    {/* Private Shell Layout */}
                    <Route
                      path="/"
                      element={
                        <ProtectedRoute>
                          <Layout />
                        </ProtectedRoute>
                      }
                    >
                      {/* Default Welcome / Placeholder Page */}
                      <Route index element={<ChatArea />} />
                    
                      {/* Dynamic Room routes */}
                      <Route path="rooms/:roomId" element={<ChatArea />} />
                    
                      {/* Create Room Modal Route */}
                      <Route path="create-room" element={<CreateRoom />} />
                    
                      {/* Food Ordering Page */}
                      <Route path="order" element={<OrderFood />} />

                      {/* Terminal Page */}
                      <Route path="terminal" element={<TerminalPage />} />
                    
                      {/* Admin Landing Selector */}
                      <Route
                        path="admin"
                        element={
                          <AdminRoute>
                            <AdminLandingPage />
                          </AdminRoute>
                        }
                      />

                      {/* System Admin Dashboard */}
                      <Route
                        path="admin/system"
                        element={
                          <AdminRoute>
                            <SystemAdminDashboard />
                          </AdminRoute>
                        }
                      />

                      {/* Menu & Order Admin Dashboard */}
                      <Route
                        path="admin/menu-orders"
                        element={
                          <AdminRoute>
                            <MenuOrderAdminDashboard />
                          </AdminRoute>
                        }
                      />
                    </Route>

                    {/* Fallback redirect */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </OrderProvider>
              </MessageNotifProvider>
            </SocketProvider>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
};

export default App;
