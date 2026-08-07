import React, { useEffect, useRef } from 'react';
import { X, Check, Palette } from 'lucide-react';
import { BUBBLE_THEMES, BubbleTheme, useTheme } from '../contexts/ThemeContext';

interface ChatThemePickerProps {
  onClose: () => void;
}

const ChatThemePicker: React.FC<ChatThemePickerProps> = ({ onClose }) => {
  const { bubbleTheme, setBubbleThemeById } = useTheme();
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    // Slight delay so the toggle button click doesn't immediately close
    const timeout = setTimeout(() => {
      document.addEventListener('mousedown', handleClick);
    }, 50);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [onClose]);

  const handleSelect = (theme: BubbleTheme) => {
    setBubbleThemeById(theme.id);
  };

  return (
    <div
      ref={panelRef}
      className="absolute top-[68px] right-3 z-50 w-80 rounded-2xl shadow-2xl border border-white/10 overflow-hidden"
      style={{
        background: 'var(--panel-bg)',
        backdropFilter: 'blur(24px)',
        border: '1px solid var(--panel-border)',
        animation: 'themePickerSlideDown 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded-lg flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${bubbleTheme.previewFrom}33, ${bubbleTheme.previewTo}22)`,
              border: `1px solid ${bubbleTheme.previewFrom}44`,
            }}
          >
            <Palette size={12} style={{ color: bubbleTheme.previewFrom }} />
          </div>
          <div>
            <p className="text-xs font-bold text-white leading-tight">Chat Bubble Theme</p>
            <p className="text-[9px] text-gray-500 leading-tight">Personalize your message style</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-all"
        >
          <X size={13} />
        </button>
      </div>

      {/* Live Preview */}
      <div className="px-4 py-3 border-b border-white/5">
        <p className="text-[9px] text-gray-600 uppercase tracking-widest font-mono mb-2.5">Live Preview</p>
        <div
          className="space-y-2 rounded-xl p-3 transition-all duration-500"
          style={{
            background: bubbleTheme.chatBgGradient,
            backgroundColor: 'rgba(0,0,0,0.25)',
            backgroundBlendMode: 'normal',
            border: '1px solid rgba(255,255,255,0.05)',
          }}
        >
          {/* Incoming message */}
          <div className="flex items-end gap-2">
            <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[8px] text-gray-400 font-bold flex-shrink-0 uppercase">
              ab
            </div>
            <div className="px-3 py-2 rounded-2xl rounded-tl-none bg-white/10 border border-white/5 text-white text-[11px] leading-relaxed max-w-[170px]">
              Hey, what's up? 👋
            </div>
          </div>
          {/* Self message with current theme */}
          <div className="flex justify-end">
            <div
              className="px-3 py-2 rounded-2xl rounded-tr-none text-white text-[11px] leading-relaxed max-w-[170px] transition-all duration-300"
              style={{
                backgroundColor: bubbleTheme.selfBg,
                border: `1px solid ${bubbleTheme.selfBorder}`,
                boxShadow: `0 0 16px ${bubbleTheme.previewFrom}18`,
              }}
            >
              Looks amazing! ✨
            </div>
          </div>
        </div>
      </div>

      {/* Theme Grid */}
      <div className="p-3">
        <p className="text-[9px] text-gray-600 uppercase tracking-widest font-mono mb-2.5 px-1">Themes</p>
        <div className="grid grid-cols-5 gap-1.5">
          {BUBBLE_THEMES.map((theme) => {
            const isSelected = theme.id === bubbleTheme.id;
            return (
              <button
                key={theme.id}
                onClick={() => handleSelect(theme)}
                title={theme.name}
                className="group flex flex-col items-center gap-1 p-1.5 rounded-xl transition-all duration-150 hover:bg-white/5"
                style={isSelected ? { background: `${theme.previewFrom}12` } : undefined}
              >
                {/* Swatch */}
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 relative overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${theme.previewFrom}, ${theme.previewTo})`,
                    border: isSelected
                      ? `2px solid ${theme.previewFrom}`
                      : '2px solid transparent',
                    boxShadow: isSelected
                      ? `0 0 14px ${theme.previewFrom}55, inset 0 0 8px rgba(255,255,255,0.1)`
                      : '0 2px 6px rgba(0,0,0,0.3)',
                    transform: isSelected ? 'scale(1.08)' : 'scale(1)',
                  }}
                >
                  {isSelected && (
                    <Check
                      size={14}
                      className="text-white drop-shadow-md"
                      strokeWidth={3}
                    />
                  )}
                </div>
                {/* Name */}
                <span
                  className="text-[8px] font-medium leading-tight text-center"
                  style={{ color: isSelected ? theme.previewFrom : '#6b7280' }}
                >
                  {theme.name.split(' ').pop()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active theme footer */}
      <div
        className="px-4 py-2.5 border-t border-white/5 flex items-center gap-2"
        style={{ background: `${bubbleTheme.previewFrom}08` }}
      >
        <span className="text-sm">{bubbleTheme.emoji}</span>
        <div className="flex-1">
          <p className="text-[10px] font-semibold" style={{ color: bubbleTheme.previewFrom }}>
            {bubbleTheme.name}
          </p>
          <p className="text-[9px] text-gray-600">Active theme</p>
        </div>
        <div
          className="w-2.5 h-2.5 rounded-full animate-pulse"
          style={{
            background: bubbleTheme.previewFrom,
            boxShadow: `0 0 6px ${bubbleTheme.previewFrom}`,
          }}
        />
      </div>

      <style>{`
        @keyframes themePickerSlideDown {
          from { opacity: 0; transform: translateY(-8px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)   scale(1);    }
        }
      `}</style>
    </div>
  );
};

export default ChatThemePicker;
