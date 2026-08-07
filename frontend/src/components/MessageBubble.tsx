import React, { useState, useEffect, useRef } from 'react';
import { Message, MessageReaction } from '../types';
import { filesAPI, ordersAPI } from '../services/api';
import { Download, File, Image, FileText, FileArchive, HelpCircle, Loader2, CheckCircle2, Clock, Smile } from 'lucide-react';
import FilePreview from './FilePreview';
import { useOrder } from '../contexts/OrderContext';
import { useTheme } from '../contexts/ThemeContext';

const REACTIONS = [
  { emoji: '👍', label: 'Like' },
  { emoji: '❤️', label: 'Heart' },
  { emoji: '😂', label: 'Haha' },
  { emoji: '😮', label: 'Wow' },
  { emoji: '😢', label: 'Sad' },
  { emoji: '😡', label: 'Angry' },
];

interface MessageBubbleProps {
  message: Message;
  isSelf: boolean;
  showHeader: boolean;
  currentUserId?: number;
  roomId?: number | null;
  onReact?: (messageId: number, reaction: string) => void;
}

const CommandResponse: React.FC<{ content: string }> = ({ content }) => {
  const { cart } = useOrder();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const commandType = content.substring(9, content.length - 1); // e.g. "shops", "menu:coco", "status:5"
  const [cmd, arg] = commandType.split(':');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        if (cmd === 'shops') {
          const res = await ordersAPI.getMenu();
          setData(res.data.shops);
        } else if (cmd === 'menu') {
          const res = await ordersAPI.getMenu();
          if (arg === 'all') {
            setData(res.data.shops);
          } else {
            const shop = res.data.shops.find((s: any) => s.slug === arg);
            setData(shop ? [shop] : []);
          }
        } else if (cmd === 'status') {
          if (arg === 'latest') {
            const res = await ordersAPI.getOrders();
            if (res.data.length > 0) {
              const latestOrder = res.data[0];
              const detailsRes = await ordersAPI.getOrder(latestOrder.id);
              setData(detailsRes.data);
            } else {
              setData(null);
            }
          } else {
            const orderId = parseInt(arg, 10);
            if (!isNaN(orderId)) {
              const res = await ordersAPI.getOrder(orderId);
              setData(res.data);
            } else {
              setError('Invalid order ID');
            }
          }
        }
      } catch (err: any) {
        console.error(err);
        setError('Failed to fetch data for command');
      } finally {
        setLoading(false);
      }
    };

    if (cmd !== 'cart') {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [cmd, arg]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-2 text-accentTeal text-xs font-semibold">
        <Loader2 className="animate-spin" size={14} />
        Processing command...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-400 text-xs py-1">
        ⚠️ {error}
      </div>
    );
  }

  if (cmd === 'shops') {
    const shops = data || [];
    return (
      <div className="space-y-3 py-2 min-w-[280px]">
        <p className="text-xs font-bold text-accentTeal uppercase tracking-wider">📋 Available Shops</p>
        <div className="grid grid-cols-1 gap-2">
          {shops.map((shop: any) => (
            <div key={shop.id} className="flex items-center gap-3 bg-white/[0.03] border border-white/5 p-3 rounded-xl hover:bg-white/[0.06] transition-all">
              <img src={`/assets/menu_images/${shop.slug}_logo.png`} alt={shop.name} className="w-10 h-10 rounded-lg object-cover" onError={(e) => { (e.target as HTMLImageElement).src = ''; }} />
              <div>
                <p className="text-xs font-bold text-white">{shop.name}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: shop.brandColor }} />
                  <span className="text-[10px] text-gray-400 font-mono">{shop.brandColor}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (cmd === 'menu') {
    const shops = data || [];
    return (
      <div className="space-y-4 py-2 max-w-sm md:max-w-md max-h-[350px] overflow-y-auto custom-scrollbar">
        {shops.map((shop: any) => (
          <div key={shop.id} className="space-y-2">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <span className="text-lg">{shop.logoEmoji}</span>
              <p className="text-xs font-bold uppercase tracking-wider text-white" style={{ color: shop.brandColor }}>{shop.name} Menu</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {shop.categories.map((cat: any) => 
                cat.items.map((item: any) => (
                  <div key={item.id} className="flex items-center justify-between bg-white/[0.02] border border-white/5 p-2 rounded-xl">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{item.emoji}</span>
                      <div>
                        <p className="text-xs font-bold text-white/90">{item.name}</p>
                        <p className="text-[10px] text-gray-500">{cat.name}</p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-accentTeal">₱{item.price}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (cmd === 'cart') {
    if (cart.length === 0) {
      return (
        <div className="py-2 text-center text-gray-500 text-xs">
          🛒 Your shopping cart is empty.
        </div>
      );
    }
    const cartTotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
    return (
      <div className="space-y-3 py-2 min-w-[280px]">
        <p className="text-xs font-bold text-accentTeal uppercase tracking-wider">🛒 Your Cart Summary</p>
        <div className="space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar">
          {cart.map((item) => (
            <div key={item.id} className="flex items-center gap-3 bg-white/[0.03] border border-white/5 p-2.5 rounded-xl">
              <span className="text-2xl flex-shrink-0">{item.menuItem.emoji}</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white/90 truncate">{item.menuItem.name}</p>
                <p className="text-[10px] text-gray-500 truncate">{item.size} • x{item.quantity}</p>
              </div>
              <span className="text-xs font-bold text-accentTeal">₱{item.subtotal}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-between items-center border-t border-white/5 pt-2 mt-1">
          <span className="text-xs text-gray-400">Total:</span>
          <span className="text-sm font-extrabold text-accentTeal">₱{cartTotal.toFixed(2)}</span>
        </div>
      </div>
    );
  }

  if (cmd === 'status') {
    const order = data;
    if (!order) {
      return (
        <div className="py-2 text-gray-500 text-xs">
          🔍 No orders found.
        </div>
      );
    }

    const statusColors: any = {
      pending: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
      preparing: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
      ready: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
      delivered: 'text-gray-400 bg-gray-400/10 border-gray-400/20',
      cancelled: 'text-rose-400 bg-rose-400/10 border-rose-400/20',
    };

    // Group items by shop
    const shopGroups: Record<string, any[]> = {};
    (order.items || []).forEach((item: any) => {
      const key = item.shopName || 'Unknown Shop';
      if (!shopGroups[key]) shopGroups[key] = [];
      shopGroups[key].push(item);
    });

    return (
      <div className="space-y-3 py-2 min-w-[280px]">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-accentTeal uppercase tracking-wider">📦 Order Status</p>
          <span className="text-[10px] text-gray-500 font-mono">#{order.id}</span>
        </div>
        <div className={`flex items-center justify-between p-3 border rounded-xl ${statusColors[order.status] || 'text-white'}`}>
          <div className="flex items-center gap-2">
            {order.status === 'ready' ? <CheckCircle2 size={16} /> : <Clock size={16} />}
            <span className="text-xs font-bold uppercase tracking-wide">{order.status}</span>
          </div>
          {order.status === 'preparing' && (
            <span className="text-[10px] font-medium opacity-80">Est. 15m remaining</span>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-[10px] text-gray-400">Customer: {order.customerName}</p>
          <p className="text-[10px] text-gray-400 font-mono">Date: {new Date(order.createdAt).toLocaleDateString()}</p>
          {order.notes && (
            <p className="text-[10px] text-gray-400">Notes: {order.notes}</p>
          )}
          {order.adminNote && (
            <p className="text-[10px] text-accentTeal font-semibold">Admin Note: {order.adminNote}</p>
          )}
        </div>
        {/* Items grouped by shop */}
        <div className="space-y-2 border-t border-white/5 pt-2">
          {Object.keys(shopGroups).length > 0 ? (
            Object.entries(shopGroups).map(([shopName, items]) => (
              <div key={shopName}>
                <p className="text-[10px] font-bold text-white/50 uppercase tracking-wider mb-1">
                  {items[0]?.shopEmoji ? `${items[0].shopEmoji} ` : '🏪 '}{shopName}
                </p>
                {items.map((item: any) => (
                  <div key={item.id} className="space-y-0.5 mb-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-gray-300">
                        {item.emoji ? `${item.emoji} ` : ''}{item.quantity}× {item.itemName} {item.size ? `(${item.size})` : ''}
                      </span>
                      <span className="text-gray-400">₱{parseFloat(item.subtotal).toFixed(0)}</span>
                    </div>
                    {(item.sugarLevel || item.iceLevel) && (
                      <p className="text-[10px] text-gray-500 pl-2">
                        {[
                          item.sugarLevel ? `🍯 ${item.sugarLevel}` : '',
                          item.iceLevel ? `🧊 ${item.iceLevel}` : ''
                        ].filter(Boolean).join(' • ')}
                      </p>
                    )}
                    {item.addons && item.addons.length > 0 && (
                      <p className="text-[10px] text-gray-500 pl-2">
                        + {item.addons.map((a: any) => `${a.name} (₱${a.price})`).join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ))
          ) : (
            // Fallback: no shop data
            (order.items || []).map((item: any) => (
              <div key={item.id} className="flex justify-between items-center text-xs">
                <span className="text-gray-300">{item.quantity}x {item.itemName} {item.size ? `(${item.size})` : ''}</span>
                <span className="text-gray-400">₱{item.subtotal}</span>
              </div>
            ))
          )}
        </div>
        <div className="flex justify-between items-center border-t border-white/5 pt-2">
          <span className="text-xs text-gray-400">Total:</span>
          <span className="text-sm font-extrabold text-accentTeal">₱{order.total.toFixed(2)}</span>
        </div>
      </div>
    );
  }

  return null;
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, isSelf, showHeader, currentUserId, onReact }) => {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [pickerPos, setPickerPos] = useState<{ top: number; left: number } | null>(null);
  const [bubbleHovered, setBubbleHovered] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { bubbleTheme, theme } = useTheme();

  // Close picker when clicking outside
  useEffect(() => {
    if (!showReactionPicker) return;
    const handleClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setShowReactionPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showReactionPicker]);

  // Group reactions: emoji -> list of users
  const reactionGroups: Record<string, MessageReaction[]> = {};
  (message.reactions || []).forEach((r) => {
    if (!reactionGroups[r.reaction]) reactionGroups[r.reaction] = [];
    reactionGroups[r.reaction].push(r);
  });
  const myReaction = currentUserId
    ? (message.reactions || []).find((r) => r.userId === currentUserId)?.reaction
    : undefined;

  const handleReact = (emoji: string) => {
    if (onReact) {
      onReact(message.id, emoji);
    }
    setShowReactionPicker(false);
  };

  const openPicker = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPickerPos({
        top: rect.top - 56,
        left: isSelf ? rect.right - 260 : rect.left,
      });
    }
    setShowReactionPicker((v) => !v);
  };

  const renderMessageContent = (content: string) => {
    const parts = content.split(/(@[a-zA-Z0-9_.-]+)/g);
    return parts.map((part, index) => {
      if (part.startsWith('@')) {
        return (
          <span
            key={index}
            className="bg-[#2dd4bf]/20 text-[#2dd4bf] border border-[#2dd4bf]/30 px-1 py-0.5 rounded font-medium select-all"
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <Image className="text-accentTeal" size={24} />;
    if (mimeType.startsWith('text/') || mimeType === 'application/pdf') return <FileText className="text-blue-400" size={24} />;
    if (mimeType.includes('zip') || mimeType.includes('tar') || mimeType.includes('compressed')) return <FileArchive className="text-amber-500" size={24} />;
    return <File className="text-gray-400" size={24} />;
  };

  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const handleDownload = () => {
    if (message.file) {
      window.open(filesAPI.getDownloadUrl(message.file.id), '_blank');
    }
  };

  const timeStr = new Date(message.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (bubbleTheme.id === 'terminal-classic') {
    const isLight = theme === 'light';
    return (
      <div className={`w-full font-mono text-[11px] select-text flex flex-col space-y-0.5 py-1 px-3 border-l-2 transition-colors rounded-r group ${
        isLight
          ? 'border-emerald-600/30 hover:border-emerald-600/60 hover:bg-emerald-600/[0.04]'
          : 'border-emerald-500/20 hover:border-emerald-500/60 hover:bg-emerald-500/[0.02]'
      }`}>
        <div className="flex items-center gap-2 select-none text-[10px]">
          <span className={isLight ? 'text-emerald-700' : 'text-emerald-600'}>[{timeStr}]</span>
          <span className={`font-bold ${isLight ? 'text-emerald-800' : 'text-emerald-500'}`}>{message.sender?.displayName || 'System'}</span>
          {isSelf && <span className={`${isLight ? 'text-emerald-700' : 'text-emerald-700'} font-bold`}>(you)</span>}
          {onReact && (
            <button
              ref={triggerRef}
              onClick={openPicker}
              title="React"
              className={`opacity-0 group-hover:opacity-100 p-0.5 rounded transition-all ml-auto ${
                isLight ? 'text-emerald-700 hover:text-emerald-900' : 'hover:text-emerald-400'
              }`}
            >
              <Smile size={10} />
            </button>
          )}
        </div>
        <div className={`pl-4 whitespace-pre-wrap break-all leading-relaxed ${isLight ? 'text-emerald-900 font-medium' : 'text-emerald-400/90'}`}>
          {message.messageType === 'text' && (
            message.content.startsWith('[COMMAND:') ? (
              <CommandResponse content={message.content} />
            ) : (
              renderMessageContent(message.content)
            )
          )}
          {message.messageType === 'image' && message.file && (
            <div className="mt-2 space-y-1 max-w-sm cursor-pointer" onClick={() => setIsPreviewOpen(true)}>
              <img
                src={filesAPI.getDownloadUrl(message.file.id)}
                alt={message.file.name}
                className={`max-h-48 rounded border transition-all ${
                  isLight
                    ? 'border-emerald-600/40 hover:border-emerald-600/80 opacity-90 hover:opacity-100'
                    : 'border-emerald-500/30 hover:border-emerald-500/80 opacity-80 hover:opacity-100'
                }`}
              />
              <p className={`text-[10px] ${isLight ? 'text-emerald-700' : 'text-emerald-600'}`}>File: {message.file.name} ({formatBytes(message.file.size)})</p>
            </div>
          )}
          {message.messageType === 'file' && message.file && (
            <div className={`mt-2 flex items-center gap-3 max-w-sm p-2.5 rounded ${
              isLight
                ? 'bg-emerald-600/5 border border-emerald-600/20'
                : 'bg-emerald-950/20 border border-emerald-500/20'
            }`}>
              <File className={isLight ? 'text-emerald-700 flex-shrink-0' : 'text-emerald-500 flex-shrink-0'} size={16} />
              <div className="flex-1 min-w-0">
                <p className={`text-[11px] font-bold truncate ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>{message.file.name}</p>
                <p className={`text-[9px] ${isLight ? 'text-emerald-600' : 'text-emerald-655'}`}>{formatBytes(message.file.size)}</p>
              </div>
              <button onClick={handleDownload} className={`p-1.5 rounded ${isLight ? 'text-emerald-700 hover:text-emerald-900 bg-emerald-600/10' : 'text-emerald-500 hover:text-emerald-300 bg-emerald-500/10'}`}>
                <Download size={12} />
              </button>
            </div>
          )}
        </div>
        
        {/* Reaction display row */}
        {Object.keys(reactionGroups).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1 pl-4">
            {Object.entries(reactionGroups).map(([emoji, users]) => {
              const isMine = users.some((u) => u.userId === currentUserId);
              return (
                <button
                  key={emoji}
                  onClick={() => onReact && onReact(message.id, emoji)}
                  className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10px] select-none ${
                    isMine
                      ? isLight
                        ? 'bg-emerald-600/10 border-emerald-600/40 text-emerald-800 font-semibold'
                        : 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                      : isLight
                        ? 'bg-black/5 border-black/10 text-emerald-800 hover:bg-black/10'
                        : 'bg-white/5 border-white/10 text-emerald-600 hover:bg-white/10 hover:border-white/20'
                  }`}
                >
                  <span>{emoji}</span>
                  {users.length > 1 && <span className="font-semibold ml-0.5 text-[9px]">{users.length}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'} space-y-1`}>
      {/* Header Info */}
      {showHeader && (
        <div className={`flex items-center gap-2 text-xs text-gray-500 mb-0.5 ${isSelf ? 'flex-row-reverse' : ''}`}>
          {!isSelf && (
            <span className="font-semibold text-gray-400">
              {message.sender?.displayName || 'System'}
            </span>
          )}
          <span>{timeStr}</span>
        </div>
      )}

      {/* Bubble Wrapper */}
      <div className={`flex items-end gap-1.5 max-w-[80%] md:max-w-[70%]`}>
        {/* Avatar (Left side of incoming message) */}
        {!isSelf && showHeader && (
          message.sender?.avatarUrl ? (
            <img src={message.sender.avatarUrl} alt="avatar" className="w-8 h-8 rounded-full object-cover flex-shrink-0 select-none self-end" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-accentTeal/10 flex items-center justify-center font-semibold text-xs text-accentTeal flex-shrink-0 select-none uppercase self-end">
              {message.sender?.displayName.substring(0, 2) || 'SYS'}
            </div>
          )
        )}
        {!isSelf && !showHeader && <div className="w-8 flex-shrink-0" />}

        {/* Reaction trigger — LEFT of bubble for self messages */}
        {isSelf && onReact && (
          <button
            ref={triggerRef}
            onClick={openPicker}
            title="React to message"
            className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-gray-400 hover:text-accentTeal border border-white/10 flex-shrink-0 mb-0.5 transition-colors"
          >
            <Smile size={14} />
          </button>
        )}

        {/* Message Content Bubble */}
        <div
          onMouseEnter={() => setBubbleHovered(true)}
          onMouseLeave={() => setBubbleHovered(false)}
          className={`px-4 py-2.5 rounded-2xl relative shadow-md transition-all ${
            isSelf
              ? 'rounded-tr-none'
              : 'lc-incoming-bubble rounded-tl-none'
          }`}
          style={
            isSelf
              ? {
                  backgroundColor: bubbleHovered ? bubbleTheme.selfHoverBg : bubbleTheme.selfBg,
                  border: `1px solid ${bubbleTheme.selfBorder}`,
                  boxShadow: `0 0 18px ${bubbleTheme.previewFrom}14`,
                  color: 'var(--color-text-primary)',
                  transition: 'background-color 0.15s ease, box-shadow 0.15s ease',
                }
              : {
                  backgroundColor: 'var(--incoming-bubble-bg)',
                  border: '1px solid var(--incoming-bubble-border)',
                  color: 'var(--incoming-bubble-text)',
                  transition: 'background-color 0.15s ease',
                }
          }
        >
          {/* 1. Text Message */}
          {message.messageType === 'text' && (
            message.content.startsWith('[COMMAND:') ? (
              <CommandResponse content={message.content} />
            ) : (
              <p className="text-[14px] leading-relaxed whitespace-pre-wrap break-all select-text">
                {renderMessageContent(message.content)}
              </p>
            )
          )}

          {/* 2. Image Message */}
          {message.messageType === 'image' && message.file && (
            <div className="space-y-1.5 min-w-[200px] cursor-pointer" onClick={() => setIsPreviewOpen(true)}>
              <img
                src={filesAPI.getDownloadUrl(message.file.id)}
                alt={message.file.name}
                className="max-h-60 rounded-xl object-cover border border-white/10 hover:opacity-90 transition-opacity"
              />
              <div className="flex items-center justify-between text-xs text-gray-400 mt-1 select-none">
                <span className="truncate max-w-[150px]">{message.file.name}</span>
                <span>{formatBytes(message.file.size)}</span>
              </div>
            </div>
          )}

          {/* 3. File Attachment Message */}
          {message.messageType === 'file' && message.file && (
            <div className="lc-file-card flex items-center gap-3 min-w-[240px] max-w-sm bg-white/5 border border-white/10 p-3 rounded-xl hover:bg-white/10 transition-colors">
              <div className="p-2 bg-white/5 rounded-lg flex-shrink-0">
                {getFileIcon(message.file.mimeType)}
              </div>
              <div className="flex-1 min-w-0">
                <h6 className="text-sm font-medium text-white truncate leading-tight select-text">
                  {message.file.name}
                </h6>
                <span className="text-xs text-gray-400 mt-0.5 block select-none">
                  {formatBytes(message.file.size)}
                </span>
              </div>
              <button
                onClick={handleDownload}
                title="Download file"
                className="p-2 text-gray-400 hover:text-accentTeal hover:bg-white/10 rounded-lg transition-all flex-shrink-0"
              >
                <Download size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Reaction trigger — RIGHT of bubble for incoming messages */}
        {!isSelf && onReact && (
          <button
            ref={triggerRef}
            onClick={openPicker}
            title="React to message"
            className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-gray-400 hover:text-accentTeal border border-white/10 flex-shrink-0 mb-0.5 transition-colors"
          >
            <Smile size={14} />
          </button>
        )}
      </div>

      {/* Reaction display row */}
      {Object.keys(reactionGroups).length > 0 && (
        <div className={`flex flex-wrap gap-1 mt-0.5 px-1 ${isSelf ? 'justify-end' : 'justify-start pl-10'}`}>
          {Object.entries(reactionGroups).map(([emoji, users]) => {
            const isMine = users.some((u) => u.userId === currentUserId);
            const tooltipNames = users.map((u) => u.displayName).join(', ');
            return (
              <button
                key={emoji}
                title={tooltipNames}
                onClick={() => onReact && onReact(message.id, emoji)}
                className={`lc-reaction-chip flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs border transition-all select-none ${
                  isMine
                    ? 'bg-accentTeal/25 border-accentTeal/50 text-white shadow-sm'
                    : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 hover:border-white/20'
                }`}
              >
                <span>{emoji}</span>
                {users.length > 1 && <span className="font-semibold ml-0.5 text-[10px]">{users.length}</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Emoji Picker Popup — fixed position to avoid overflow clipping */}
      {showReactionPicker && pickerPos && (
        <div
          ref={pickerRef}
          className="lc-reaction-picker flex gap-1 backdrop-blur-xl rounded-2xl shadow-2xl p-2"
          style={{
            position: 'fixed',
            top: pickerPos.top,
            left: pickerPos.left,
            zIndex: 9999,
            background: 'var(--panel-bg)',
            border: '1px solid var(--panel-border)',
          }}
        >
          {REACTIONS.map(({ emoji, label }) => (
            <button
              key={emoji}
              title={label}
              onClick={() => handleReact(emoji)}
              className={`text-xl px-2 py-1 rounded-xl transition-all hover:scale-125 hover:bg-white/10 ${
                myReaction === emoji ? 'bg-accentTeal/20 ring-1 ring-accentTeal/50' : ''
              }`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* File Preview Modal for Zooming Images / File Info */}
      {isPreviewOpen && message.file && (
        <FilePreview file={message.file} onClose={() => setIsPreviewOpen(false)} />
      )}
    </div>
  );
};

export default MessageBubble;
