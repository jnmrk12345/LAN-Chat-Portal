import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import { useTheme } from '../contexts/ThemeContext';
import { motion } from 'framer-motion';
import { Lock, Mail, User, Shield, Loader2, ArrowRight, Sun, Moon } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim() || !email.trim() || !displayName.trim() || !password.trim()) {
      showToast('All fields are required', 'error');
      return;
    }

    if (username.trim().length < 3) {
      showToast('Username must be at least 3 characters', 'error');
      return;
    }

    if (password.trim().length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return;
    }

    setLoading(true);
    try {
      await register(username.trim(), email.trim(), displayName.trim(), password.trim());
      showToast('Account created successfully', 'success');
      navigate('/');
    } catch (err: any) {
      console.error(err);
      showToast(err.response?.data?.error || 'Registration failed. Try a different username/email.', 'error');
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
            <p className="text-[9px] font-mono uppercase tracking-widest text-accentTeal">Premium LAN Portal</p>
          </div>
        </div>

        {/* Central SVG illustration representing registration, secure access keys, networking */}
        <div className="relative z-10 flex items-center justify-center my-auto">
          <svg className="w-80 h-80" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00d2ff" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#7a00ff" stopOpacity="0.8" />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Orbiting rings */}
            <circle cx="100" cy="100" r="65" stroke="url(#shieldGrad)" strokeWidth="1" strokeDasharray="3 6" className="animate-[spin_25s_linear_infinite]" />
            <circle cx="100" cy="100" r="50" stroke="url(#shieldGrad)" strokeWidth="0.5" className="opacity-40" />

            {/* Glowing Core: Shield / Key lock */}
            <g transform="translate(100, 100)" className="animate-pulse">
              <circle cx="0" cy="0" r="22" fill="#111827" stroke="url(#shieldGrad)" strokeWidth="2" filter="url(#glow)" />
              <text x="0" y="5" textAnchor="middle" fill="#00d2ff" fontSize="16" fontWeight="bold">🔑</text>
            </g>

            {/* Floating details */}
            <g transform="translate(100, 35)" className="animate-[bounce_3.2s_infinite_alternate]">
              <circle cx="0" cy="0" r="14" fill="#111827" stroke="#00f5c8" strokeWidth="1" />
              <text x="0" y="3.5" textAnchor="middle" fill="#00f5c8" fontSize="10">👤</text>
            </g>

            <g transform="translate(48, 120)" className="animate-[bounce_3.8s_infinite_alternate_1.5s]">
              <circle cx="0" cy="0" r="14" fill="#111827" stroke="#7a00ff" strokeWidth="1" />
              <text x="0" y="3.5" textAnchor="middle" fill="#7a00ff" fontSize="10">✉️</text>
            </g>

            <g transform="translate(152, 120)" className="animate-[bounce_3.5s_infinite_alternate_0.8s]">
              <circle cx="0" cy="0" r="14" fill="#111827" stroke="#00d2ff" strokeWidth="1" />
              <text x="0" y="3.5" textAnchor="middle" fill="#00d2ff" fontSize="10">🔒</text>
            </g>
          </svg>
        </div>

        {/* Footer info text */}
        <div className="relative z-10 space-y-2">
          <h3 className="text-sm font-bold text-white tracking-wide">Register a Terminal Account</h3>
          <p className="text-xs text-gray-500 max-w-sm leading-relaxed">
            Create your display identity, choose a secure username, and link your LAN workspace profile to get started with group chats and localized lunch deliveries.
          </p>
        </div>
      </div>

      {/* Right Panel: Register Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 lg:px-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full max-w-md bg-white/[0.02] border border-white/10 rounded-3xl p-8 lg:p-10 shadow-2xl relative backdrop-blur-xl"
          style={{
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.3)',
          }}
        >
          {/* Logo visible only on mobile */}
          <div className="flex flex-col items-center lg:hidden mb-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyberPurple to-accentTeal flex items-center justify-center shadow-lg mb-2">
              <span className="text-2xl">💬</span>
            </div>
            <h2 className="text-2xl font-extrabold bg-gradient-to-r from-accentTeal via-cyberBlue to-cyberPurple bg-clip-text text-transparent">
              Create Account
            </h2>
            <p className="text-[9px] font-mono uppercase tracking-widest text-accentTeal mt-1">Local Network Command Center</p>
          </div>

          <div className="hidden lg:block mb-6">
            <h2 className="text-2xl font-extrabold text-white tracking-tight">
              Create Account
            </h2>
            <p className="text-xs text-gray-400 mt-1">Register a new profile on the local server</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Display Name Input */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Display Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3 text-gray-500" size={14} />
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/5 hover:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl text-xs transition-all text-white placeholder-gray-500 font-sans focus:outline-none"
                />
              </div>
            </div>

            {/* Username Input */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Username</label>
              <div className="relative">
                <Shield className="absolute left-3 top-3 text-gray-500" size={14} />
                <input
                  type="text"
                  placeholder="Choose username (min 3 chars)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/5 hover:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl text-xs transition-all text-white placeholder-gray-500 font-sans focus:outline-none"
                />
              </div>
            </div>

            {/* Email Input */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 text-gray-500" size={14} />
                <input
                  type="email"
                  placeholder="Enter email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/5 hover:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl text-xs transition-all text-white placeholder-gray-500 font-sans focus:outline-none"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Password (min 6 chars)</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 text-gray-500" size={14} />
                <input
                  type="password"
                  placeholder="Choose secure password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/5 hover:border-white/10 focus:border-accentTeal/40 focus:ring-1 focus:ring-accentTeal/20 rounded-xl text-xs transition-all text-white placeholder-gray-500 font-sans focus:outline-none"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 mt-2 bg-gradient-to-r from-accentTeal to-emerald-500 hover:from-accentTealHover hover:to-emerald-400 text-slate-950 font-bold rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-accentTeal/20 hover:shadow-accentTeal/35 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={16} />
              ) : (
                <>
                  Register Terminal Profile
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Bottom link */}
          <div className="text-center mt-5 pt-4 border-t border-white/5">
            <p className="text-xs text-gray-500">
              Already registered?{' '}
              <Link to="/login" className="text-accentTeal hover:text-emerald-400 font-bold transition-colors">
                Log In
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default RegisterPage;
