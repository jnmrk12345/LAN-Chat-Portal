import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { Menu, X, MessageSquare, ShoppingCart, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const Layout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+O opens order page
      if (e.ctrlKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        navigate('/order');
      }
      // Ctrl+A opens admin dashboard
      if (e.ctrlKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (user?.isAdmin) {
          navigate('/admin');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, user]);

  const currentPath = location.pathname;
  const isChatActive = currentPath === '/' || currentPath.startsWith('/rooms/');
  const isOrderActive = currentPath === '/order';
  const isAdminActive = currentPath === '/admin';

  return (
    <div className="flex h-screen w-screen bg-darkBg bg-grid-pattern bg-grid-size overflow-hidden text-white font-mono relative">
      <div className="bg-glow-orb" />
      {/* Mobile Hamburger Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white/5 backdrop-blur-md border-b border-white/10 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold bg-gradient-to-r from-accentTeal to-emerald-400 bg-clip-text text-transparent">
            LanChat
          </span>
        </div>
        <button
          onClick={toggleSidebar}
          className="p-2 text-gray-400 hover:text-white transition-colors focus:outline-none"
        >
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar - Desktop and Mobile Drawer */}
      <div
        className={`fixed inset-y-0 left-0 transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:relative lg:translate-x-0 transition-transform duration-300 ease-in-out z-50 w-80 lg:w-80 h-full border-r border-white/10 lg:pt-0 pt-16 flex-shrink-0`}
      >
        {/* Backdrop for mobile drawer */}
        {isSidebarOpen && (
          <div
            onClick={toggleSidebar}
            className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[-1]"
          />
        )}
        <Sidebar closeMobileSidebar={() => setIsSidebarOpen(false)} />
      </div>

      {/* Main Content Area */}
      <main className="flex-1 h-full lg:pt-0 pt-16 relative overflow-hidden flex flex-col">
        {/* Tabbed Global Navigation Header */}
        <div className="lc-nav-header flex-shrink-0 h-14 border-b border-white/5 bg-[#080816]/40 backdrop-blur-xl flex items-center justify-between px-6 z-10">
          <div className="flex gap-2">
            <button
              onClick={() => navigate('/')}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                isChatActive
                  ? 'bg-accentTeal/10 text-accentTeal border border-accentTeal/30 shadow-neon-teal'
                  : 'lc-nav-btn text-gray-400 hover:text-white hover:bg-white/[0.03] border border-transparent'
              }`}
            >
              <MessageSquare size={14} />
              Chat
            </button>

            {user?.isAdmin && (
              <button
                onClick={() => navigate('/admin')}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                  isAdminActive
                    ? 'bg-accentTeal/10 text-accentTeal border border-accentTeal/30 shadow-neon-teal'
                    : 'lc-nav-btn text-gray-400 hover:text-white hover:bg-white/[0.03] border border-transparent'
                }`}
              >
                <Shield size={14} />
                Admin
              </button>
            )}
          </div>

          <div>
            <button
              onClick={() => navigate('/order')}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                isOrderActive
                  ? 'bg-accentTeal/10 text-accentTeal border border-accentTeal/30 shadow-neon-teal'
                  : 'lc-nav-btn text-gray-400 hover:text-white hover:bg-white/[0.03] border border-transparent'
              }`}
              id="nav-order-btn"
            >
              <ShoppingCart size={14} />
              Order Food
            </button>
          </div>
        </div>

        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
