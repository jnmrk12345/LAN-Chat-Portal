import React, { createContext, useContext, useState, useEffect } from 'react';

type Theme = 'light' | 'dark';

export interface BubbleTheme {
  id: string;
  name: string;
  emoji: string;
  selfBg: string;
  selfBorder: string;
  selfHoverBg: string;
  previewFrom: string;
  previewTo: string;
  chatBgGradient: string;
}

export const BUBBLE_THEMES: BubbleTheme[] = [
  {
    id: 'terminal-classic',
    name: 'Terminal Classic',
    emoji: '📟',
    selfBg: 'rgba(16, 185, 129, 0.08)',
    selfBorder: 'rgba(16, 185, 129, 0.35)',
    selfHoverBg: 'rgba(16, 185, 129, 0.15)',
    previewFrom: '#10b981',
    previewTo: '#059669',
    chatBgGradient: 'linear-gradient(to bottom, #030309, #05050f)',
  },
  {
    id: 'cyber-teal',
    name: 'Cyber Teal',
    emoji: '🌊',
    selfBg: 'rgba(0, 245, 200, 0.15)',
    selfBorder: 'rgba(0, 245, 200, 0.28)',
    selfHoverBg: 'rgba(0, 245, 200, 0.22)',
    previewFrom: '#00f5c8',
    previewTo: '#00b894',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(0,245,200,0.06) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(0,245,200,0.04) 0%, transparent 70%)',
  },
  {
    id: 'neon-purple',
    name: 'Neon Purple',
    emoji: '💜',
    selfBg: 'rgba(122, 0, 255, 0.18)',
    selfBorder: 'rgba(122, 0, 255, 0.32)',
    selfHoverBg: 'rgba(122, 0, 255, 0.25)',
    previewFrom: '#7a00ff',
    previewTo: '#5500bb',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(122,0,255,0.08) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(122,0,255,0.05) 0%, transparent 70%)',
  },
  {
    id: 'cyber-blue',
    name: 'Cyber Blue',
    emoji: '💙',
    selfBg: 'rgba(0, 212, 255, 0.15)',
    selfBorder: 'rgba(0, 212, 255, 0.28)',
    selfHoverBg: 'rgba(0, 212, 255, 0.22)',
    previewFrom: '#00d4ff',
    previewTo: '#0099cc',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(0,212,255,0.06) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(0,212,255,0.04) 0%, transparent 70%)',
  },
  {
    id: 'neon-pink',
    name: 'Neon Pink',
    emoji: '💗',
    selfBg: 'rgba(255, 0, 127, 0.15)',
    selfBorder: 'rgba(255, 0, 127, 0.28)',
    selfHoverBg: 'rgba(255, 0, 127, 0.22)',
    previewFrom: '#ff007f',
    previewTo: '#cc0055',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(255,0,127,0.07) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(255,0,127,0.04) 0%, transparent 70%)',
  },
  {
    id: 'amber',
    name: 'Solar Amber',
    emoji: '🔥',
    selfBg: 'rgba(245, 158, 11, 0.15)',
    selfBorder: 'rgba(245, 158, 11, 0.28)',
    selfHoverBg: 'rgba(245, 158, 11, 0.22)',
    previewFrom: '#f59e0b',
    previewTo: '#d97706',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(245,158,11,0.06) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(245,158,11,0.04) 0%, transparent 70%)',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    emoji: '💚',
    selfBg: 'rgba(16, 185, 129, 0.15)',
    selfBorder: 'rgba(16, 185, 129, 0.28)',
    selfHoverBg: 'rgba(16, 185, 129, 0.22)',
    previewFrom: '#10b981',
    previewTo: '#059669',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(16,185,129,0.06) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(16,185,129,0.04) 0%, transparent 70%)',
  },
  {
    id: 'rose',
    name: 'Rose',
    emoji: '🌹',
    selfBg: 'rgba(244, 63, 94, 0.15)',
    selfBorder: 'rgba(244, 63, 94, 0.28)',
    selfHoverBg: 'rgba(244, 63, 94, 0.22)',
    previewFrom: '#f43f5e',
    previewTo: '#e11d48',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(244,63,94,0.07) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(244,63,94,0.04) 0%, transparent 70%)',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    emoji: '🔮',
    selfBg: 'rgba(99, 102, 241, 0.18)',
    selfBorder: 'rgba(99, 102, 241, 0.30)',
    selfHoverBg: 'rgba(99, 102, 241, 0.25)',
    previewFrom: '#6366f1',
    previewTo: '#4f46e5',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(99,102,241,0.08) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(99,102,241,0.05) 0%, transparent 70%)',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    emoji: '🌅',
    selfBg: 'rgba(251, 113, 133, 0.13)',
    selfBorder: 'rgba(249, 115, 22, 0.28)',
    selfHoverBg: 'rgba(251, 113, 133, 0.20)',
    previewFrom: '#fb7185',
    previewTo: '#f97316',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(251,113,133,0.07) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(249,115,22,0.05) 0%, transparent 70%)',
  },
  {
    id: 'ghost',
    name: 'Ghost',
    emoji: '👻',
    selfBg: 'rgba(255, 255, 255, 0.07)',
    selfBorder: 'rgba(255, 255, 255, 0.15)',
    selfHoverBg: 'rgba(255, 255, 255, 0.12)',
    previewFrom: '#9ca3af',
    previewTo: '#6b7280',
    chatBgGradient:
      'radial-gradient(ellipse 70% 50% at 85% 10%, rgba(156,163,175,0.04) 0%, transparent 70%), radial-gradient(ellipse 60% 50% at 15% 90%, rgba(107,114,128,0.03) 0%, transparent 70%)',
  },
];

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  bubbleTheme: BubbleTheme;
  setBubbleThemeById: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localStorage.getItem('theme');
    if (stored === 'light' || stored === 'dark') return stored;
    // Default to dark mode since lanchat is designed as a cyberpunk dark-themed app
    return 'dark';
  });

  const [bubbleThemeId, setBubbleThemeId] = useState<string>(() => {
    const stored = localStorage.getItem('bubbleTheme');
    if (stored && BUBBLE_THEMES.find((t) => t.id === stored)) return stored;
    return 'terminal-classic';
  });

  const bubbleTheme = BUBBLE_THEMES.find((t) => t.id === bubbleThemeId) || BUBBLE_THEMES[0];

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const setBubbleThemeById = (id: string) => {
    if (BUBBLE_THEMES.find((t) => t.id === id)) {
      setBubbleThemeId(id);
      localStorage.setItem('bubbleTheme', id);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, bubbleTheme, setBubbleThemeById }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
