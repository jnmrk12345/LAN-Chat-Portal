import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { useTheme } from '../contexts/ThemeContext';
import { motion } from 'framer-motion';
import { Lock, Mail, Loader2, ArrowRight, Sun, Moon, MessageSquare, Coffee, Shield } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [loginVal, setLoginVal] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginVal.trim() || !password.trim()) {
      showToast('Please enter your credentials', 'error');
      return;
    }

    setLoading(true);
    try {
      await login(loginVal.trim(), password.trim());
      showToast('Logged in successfully', 'success');
      navigate('/');
    } catch (err: any) {
      console.error(err);
      showToast(err.response?.data?.error || 'Invalid username/email or password', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-screen h-screen flex bg-darkBg text-white font-sans overflow-hidden relative select-none">
      {/* Background Decorative Mesh Orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-gradient-radial from-accentTeal/10 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-gradient-radial from-cyberPurple/10 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute inset-0 bg-grid-pattern bg-grid-size opacity-[0.03] pointer-events-none" />

      {/* Floating Theme Switcher */}
      <div className="absolute top-6 right-6 z-50">
        <button
          onClick={toggleTheme}
          className="p-3 bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 rounded-2xl transition-all shadow-lg backdrop-blur-md text-gray-300 hover:text-white"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      {/* Left Panel: Cool Graphical Sidebar (Hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden bg-white/[0.01] border-r border-white/5">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0c0c24]/40 via-transparent to-[#05050f]/80 pointer-events-none" />
        
        {/* Logo Brand Header */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyberPurple to-accentTeal flex items-center justify-center shadow-lg shadow-cyberPurple/20">
            <span className="text-xl">💬</span>
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-wider bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
              LANCHAT
            </h1>
            <p className="text-[9px] font-mono uppercase tracking-widest text-accentTeal">JM LAN Portal</p>
          </div>
        </div>

        {/* Central SVG illustration representing LAN nodes & Food orders */}
        <div className="relative z-10 flex items-center justify-center my-auto">
          <svg className="w-80 h-80" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="circleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00f5c8" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#7a00ff" stopOpacity="0.8" />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Glowing Network Circles */}
            <circle cx="100" cy="100" r="60" stroke="url(#circleGrad)" strokeWidth="1" strokeDasharray="4 8" className="animate-[spin_40s_linear_infinite]" />
            <circle cx="100" cy="100" r="45" stroke="url(#circleGrad)" strokeWidth="0.75" className="opacity-40" />
            <circle cx="100" cy="100" r="75" stroke="url(#circleGrad)" strokeWidth="0.5" strokeDasharray="8 12" className="animate-[spin_60s_linear_infinite_reverse] opacity-60" />

            {/* Network Connections */}
            <line x1="100" y1="40" x2="60" y2="130" stroke="url(#circleGrad)" strokeWidth="0.75" className="opacity-30" />
            <line x1="60" y1="130" x2="140" y2="130" stroke="url(#circleGrad)" strokeWidth="0.75" className="opacity-30" />
            <line x1="140" y1="130" x2="100" y2="40" stroke="url(#circleGrad)" strokeWidth="0.75" className="opacity-30" />

            {/* Central glowing core */}
            <circle cx="100" cy="100" r="14" fill="url(#circleGrad)" filter="url(#glow)" className="animate-pulse" />
            <text x="100" y="105" textAnchor="middle" fill="#05050f" fontSize="13" fontWeight="bold">💬</text>

            {/* Node 1: Chat Message */}
            <g transform="translate(100, 32)" className="animate-[bounce_3s_infinite_alternate]">
              <circle cx="0" cy="0" r="18" fill="#111827" stroke="#00f5c8" strokeWidth="1.5" filter="url(#glow)" />
              <text x="0" y="4" textAnchor="middle" fill="#00f5c8" fontSize="12">💬</text>
            </g>

            {/* Node 2: Coffee Cup (Dining) */}
            <g transform="translate(50, 125)" className="animate-[bounce_4s_infinite_alternate_2s]">
              <circle cx="0" cy="0" r="18" fill="#111827" stroke="#7a00ff" strokeWidth="1.5" filter="url(#glow)" />
              <text x="0" y="4" textAnchor="middle" fill="#7a00ff" fontSize="12">☕</text>
            </g>

            {/* Node 3: Boba Milk Tea */}
            <g transform="translate(150, 125)" className="animate-[bounce_3.5s_infinite_alternate_1s]">
              <circle cx="0" cy="0" r="18" fill="#111827" stroke="#00d2ff" strokeWidth="1.5" filter="url(#glow)" />
              <text x="0" y="4" textAnchor="middle" fill="#00d2ff" fontSize="12">🧋</text>
            </g>

            {/* Orbiting data packets */}
            <circle cx="100" cy="40" r="3" fill="#00f5c8" className="animate-ping" />
            <circle cx="140" cy="130" r="3" fill="#00d2ff" className="animate-ping" />
          </svg>
        </div>

        {/* Footer info text */}
        <div className="relative z-10 space-y-2">
          <h3 className="text-sm font-bold text-white tracking-wide">Instant Local Communications & Dining</h3>
          <p className="text-xs text-gray-500 max-w-sm leading-relaxed">
            Send real-time encrypted messages, share files instantly, make secure video calls, and order food and drinks straight to your desk over the LAN.
          </p>
        </div>
      </div>

      {/* Right Panel: Login Card Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 lg:px-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full max-w-md bg-white/[0.02] dark:bg-white/[0.02] border border-white/10 rounded-3xl p-8 lg:p-10 shadow-2xl relative backdrop-blur-xl"
          style={{
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)',
          }}
        >
          {/* Logo visible only on mobile */}
          <div className="flex flex-col items-center lg:hidden mb-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyberPurple to-accentTeal flex items-center justify-center shadow-lg mb-2">
              <span className="text-2xl">💬</span>
            </div>
            <h2 className="text-2xl font-extrabold bg-gradient-to-r from-accentTeal via-cyberBlue to-cyberPurple bg-clip-text text-transparent">
              LanChat Portal
            </h2>
            <p className="text-[9px] font-mono uppercase tracking-widest text-accentTeal mt-1">Local Network Command Center</p>
          </div>

          <div className="hidden lg:block mb-8">
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              Sign In
            </h2>
            <p className="text-xs text-gray-400 mt-1">Authenticate to access the LAN terminal</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username/Email input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Username or Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3.5 text-gray-500" size={14} />
                <input
                  type="text"
                  placeholder="Enter username or email"
                  value={loginVal}
                  onChange={(e) => setLoginVal(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/[0.03] border border-white/5 hover:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl text-xs transition-all text-white placeholder-gray-500 font-sans focus:outline-none"
                />
              </div>
            </div>

            {/* Password input */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Password</label>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-3.5 text-gray-500" size={14} />
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-white/[0.03] border border-white/5 hover:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl text-xs transition-all text-white placeholder-gray-500 font-sans focus:outline-none"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 mt-2 bg-gradient-to-r from-accentTeal to-emerald-500 hover:from-accentTealHover hover:to-emerald-400 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-accentTeal/20 hover:shadow-accentTeal/35 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={16} />
              ) : (
                <>
                  Initialize Connection
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Bottom link */}
          <div className="text-center mt-6 pt-4 border-t border-white/5">
            <p className="text-xs text-gray-500">
              Need access credentials?{' '}
              <Link to="/register" className="text-accentTeal hover:text-emerald-400 font-bold transition-colors">
                Sign Up
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
