import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, ShoppingCart, Users, MessageSquare, Coffee, ChevronRight, ArrowLeft, Network, Activity } from 'lucide-react';

const AdminLandingPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-10 custom-scrollbar bg-darkBg text-white select-none">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-white/10 pb-5 mb-8">
        <button
          onClick={() => navigate('/')}
          className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl transition-all text-gray-400 hover:text-white"
        >
          <ArrowLeft size={15} />
        </button>
        <div>
          <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
            <Shield className="text-accentTeal" size={24} />
            Administrator Portal
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Select a dashboard to manage</p>
        </div>
      </div>

      {/* Landing cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl">
        {/* System Admin */}
        <button
          onClick={() => navigate('/admin/system')}
          className="group relative text-left bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-accentTeal/30 rounded-3xl p-8 transition-all shadow-lg hover:shadow-accentTeal/5 hover:-translate-y-0.5"
        >
          {/* Glow ring */}
          <div className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: 'radial-gradient(ellipse at top left, rgba(0,212,170,0.05), transparent 70%)' }} />

          <div className="relative z-10">
            {/* Icon row */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-14 h-14 bg-accentTeal/10 border border-accentTeal/25 rounded-2xl flex items-center justify-center shadow-sm">
                <Shield className="text-accentTeal" size={28} />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  <Users size={10} /> Users & Rooms
                </div>
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  <MessageSquare size={10} /> Analytics & Telemetry
                </div>
              </div>
            </div>

            <h2 className="text-lg font-extrabold text-white group-hover:text-accentTeal transition-colors mb-2">
              System Administration
            </h2>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
              Manage user accounts, assign roles, delete chat rooms, monitor real-time online activity, and review platform analytics charts.
            </p>

            {/* Feature pills */}
            <div className="flex flex-wrap gap-2 mt-5">
              {['User Roles', 'Room Deletion', 'Reg. Charts', 'Live Users'].map(f => (
                <span key={f} className="px-2.5 py-1 bg-white/5 border border-white/10 text-gray-400 text-[10px] font-semibold rounded-lg">{f}</span>
              ))}
            </div>

            <div className="flex items-center gap-2 mt-6 text-accentTeal text-xs font-bold group-hover:gap-3 transition-all">
              Open Dashboard <ChevronRight size={14} />
            </div>
          </div>
        </button>

        {/* Menu & Order Admin */}
        <button
          onClick={() => navigate('/admin/menu-orders')}
          className="group relative text-left bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-orange-400/30 rounded-3xl p-8 transition-all shadow-lg hover:shadow-orange-400/5 hover:-translate-y-0.5"
        >
          <div className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: 'radial-gradient(ellipse at top left, rgba(251,146,60,0.05), transparent 70%)' }} />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-14 h-14 bg-orange-400/10 border border-orange-400/25 rounded-2xl flex items-center justify-center shadow-sm">
                <ShoppingCart className="text-orange-400" size={28} />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  <Coffee size={10} /> Menu Customization
                </div>
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  <ShoppingCart size={10} /> Order Management
                </div>
              </div>
            </div>

            <h2 className="text-lg font-extrabold text-white group-hover:text-orange-400 transition-colors mb-2">
              Menu & Order Administration
            </h2>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
              Manage dining shops, menu categories, item prices, availability, and images. Monitor and update the status of customer orders in real time.
            </p>

            <div className="flex flex-wrap gap-2 mt-5">
              {['Shop Editor', 'Menu Items', 'Order Status', 'Addons & Sizes'].map(f => (
                <span key={f} className="px-2.5 py-1 bg-white/5 border border-white/10 text-gray-400 text-[10px] font-semibold rounded-lg">{f}</span>
              ))}
            </div>

            <div className="flex items-center gap-2 mt-6 text-orange-400 text-xs font-bold group-hover:gap-3 transition-all">
              Open Dashboard <ChevronRight size={14} />
            </div>
          </div>
        </button>

        {/* Network Monitor */}
        <button
          onClick={() => navigate('/admin/system', { state: { tab: 'network' } })}
          className="group relative text-left bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-cyberBlue/30 rounded-3xl p-8 transition-all shadow-lg hover:shadow-cyberBlue/5 hover:-translate-y-0.5"
        >
          {/* Glow ring */}
          <div className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: 'radial-gradient(ellipse at top left, rgba(0,212,255,0.05), transparent 70%)' }} />

          <div className="relative z-10">
            {/* Icon row */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-14 h-14 bg-cyberBlue/10 border border-cyberBlue/25 rounded-2xl flex items-center justify-center shadow-sm">
                <Network className="text-cyberBlue animate-pulse" size={28} />
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  <Network size={10} /> LAN Status
                </div>
                <div className="flex items-center gap-2 text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  <Activity size={10} /> Active Nodes
                </div>
              </div>
            </div>

            <h2 className="text-lg font-extrabold text-white group-hover:text-cyberBlue transition-colors mb-2">
              Network Monitor
            </h2>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
              View live user IP connections, socket diagnostic logs, check server system configurations, CPU/RAM telemetry and network interfaces.
            </p>

            <div className="flex flex-wrap gap-2 mt-5">
              {['IP Mapping', 'System NICs', 'DNS Diagnostics', 'Socket Logs'].map(f => (
                <span key={f} className="px-2.5 py-1 bg-white/5 border border-white/10 text-gray-400 text-[10px] font-semibold rounded-lg">{f}</span>
              ))}
            </div>

            <div className="flex items-center gap-2 mt-6 text-cyberBlue text-xs font-bold group-hover:gap-3 transition-all">
              Open Monitor <ChevronRight size={14} />
            </div>
          </div>
        </button>
      </div>

      {/* Footer hint */}
      <p className="text-[11px] text-gray-600 mt-8">
        You are logged in as an administrator. All dashboards are full-privileged.
      </p>
    </div>
  );
};

export default AdminLandingPage;
