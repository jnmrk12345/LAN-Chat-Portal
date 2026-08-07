import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare, Phone, Video, X, Bell } from 'lucide-react';

export type MsgNotifType = 'message' | 'call' | 'video';

export interface MessageNotification {
  id: string;
  type: MsgNotifType;
  senderName: string;
  senderInitials: string;
  senderAvatarUrl?: string;
  roomName: string;
  preview: string;
  roomId?: number;
  onClick?: () => void;
}

interface MsgNotifContextType {
  pushNotification: (n: Omit<MessageNotification, 'id'>) => void;
}

const MsgNotifContext = createContext<MsgNotifContextType | undefined>(undefined);

const TYPE_CONFIG: Record<MsgNotifType, { icon: React.ReactNode; accent: string; label: string }> = {
  message: {
    icon: <MessageSquare size={13} />,
    accent: '#00f5c8',
    label: 'New Message',
  },
  call: {
    icon: <Phone size={13} />,
    accent: '#60a5fa',
    label: 'Incoming Call',
  },
  video: {
    icon: <Video size={13} />,
    accent: '#a78bfa',
    label: 'Video Call',
  },
};

const MAX_VISIBLE = 4;
const AUTO_DISMISS_MS = 5500;

export const MessageNotifProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifs, setNotifs] = useState<MessageNotification[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismiss = useCallback((id: string) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setNotifs((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const pushNotification = useCallback(
    (n: Omit<MessageNotification, 'id'>) => {
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const full: MessageNotification = { ...n, id };

      setNotifs((prev) => {
        const next = [full, ...prev].slice(0, MAX_VISIBLE);
        return next;
      });

      timers.current[id] = setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss]
  );

  return (
    <MsgNotifContext.Provider value={{ pushNotification }}>
      {children}

      {/* ── Top-center notification stack ── */}
      <div
        style={{
          position: 'fixed',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          width: '360px',
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence initial={false}>
          {notifs.map((notif) => {
            const cfg = TYPE_CONFIG[notif.type];
            return (
              <motion.div
                key={notif.id}
                layout
                initial={{ opacity: 0, y: -24, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                style={{ pointerEvents: 'auto' }}
              >
                <div
                  onClick={() => {
                    notif.onClick?.();
                    dismiss(notif.id);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 12px',
                    borderRadius: '14px',
                    background: 'rgba(8, 8, 28, 0.92)',
                    backdropFilter: 'blur(16px)',
                    border: `1px solid ${cfg.accent}28`,
                    boxShadow: `0 4px 28px rgba(0,0,0,0.55), 0 0 0 1px ${cfg.accent}12`,
                    cursor: notif.onClick ? 'pointer' : 'default',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {/* Subtle left accent bar */}
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      bottom: 0,
                      width: '3px',
                      background: cfg.accent,
                      borderRadius: '14px 0 0 14px',
                    }}
                  />

                  {/* Avatar */}
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: `linear-gradient(135deg, ${cfg.accent}55, ${cfg.accent}22)`,
                      border: `1.5px solid ${cfg.accent}44`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '12px',
                      color: cfg.accent,
                      flexShrink: 0,
                      textTransform: 'uppercase',
                      overflow: 'hidden',
                    }}
                  >
                    {notif.senderAvatarUrl ? (
                      <img src={notif.senderAvatarUrl} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      notif.senderInitials
                    )}
                  </div>

                  {/* Text */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Row 1: badge + name */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '2px' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          color: cfg.accent,
                          fontSize: '9px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                        }}
                      >
                        {cfg.icon}
                        {cfg.label}
                      </span>
                      <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: '9px' }}>·</span>
                      <span
                        style={{
                          color: 'rgba(255,255,255,0.5)',
                          fontSize: '9px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {notif.roomName}
                      </span>
                    </div>
                    {/* Row 2: sender + preview */}
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px', overflow: 'hidden' }}>
                      <span
                        style={{
                          color: '#fff',
                          fontWeight: 700,
                          fontSize: '12px',
                          flexShrink: 0,
                        }}
                      >
                        {notif.senderName}
                      </span>
                      <span
                        style={{
                          color: 'rgba(255,255,255,0.45)',
                          fontSize: '11px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          flex: 1,
                        }}
                      >
                        {notif.preview}
                      </span>
                    </div>
                  </div>

                  {/* Dismiss button */}
                  <button
                    onClick={(e) => { e.stopPropagation(); dismiss(notif.id); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: '3px',
                      cursor: 'pointer',
                      color: 'rgba(255,255,255,0.3)',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      flexShrink: 0,
                      transition: 'color 0.15s',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#fff')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}
                  >
                    <X size={12} />
                  </button>

                  {/* Auto-dismiss progress bar */}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: '2px',
                      background: 'rgba(255,255,255,0.05)',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        background: cfg.accent,
                        animation: `lc-notif-shrink ${AUTO_DISMISS_MS}ms linear forwards`,
                        opacity: 0.7,
                      }}
                    />
                  </div>
                </div>

                <style>{`
                  @keyframes lc-notif-shrink {
                    from { width: 100%; }
                    to   { width: 0%; }
                  }
                `}</style>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </MsgNotifContext.Provider>
  );
};

export const useMessageNotif = () => {
  const ctx = useContext(MsgNotifContext);
  if (!ctx) throw new Error('useMessageNotif must be used within MessageNotifProvider');
  return ctx;
};

export default MessageNotifProvider;
