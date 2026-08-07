import React, { useState, useRef, useEffect } from 'react';
import { useSocket } from '../contexts/SocketContext';
import { Send, Smile, Paperclip } from 'lucide-react';
import { User } from '../types';
import { useTheme } from '../contexts/ThemeContext';

interface MessageInputProps {
  roomId: number;
  onOpenUpload: () => void;
  onMessageSent?: () => void;
  members?: User[];
}

const EMOJIS = [
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇',
  '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚',
  '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩',
  '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😣',
  '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬',
  '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗',
  '🤔', '🤭', '🤫', '🤥', '😶', '😐', '😑', '😬', '🙄', '😯',
  '👍', '👎', '👌', '👊', '✊', '🤛', '🤜', '🤝', '🙌', '👏',
  '🙏', '💪', '❤️', '🔥', '✨', '🎉', '💡', '💬', '🚀', '⭐'
];

export const MessageInput: React.FC<MessageInputProps> = ({ roomId, onOpenUpload, onMessageSent, members }) => {
  const { sendMessage, emitTyping } = useSocket();
  const { bubbleTheme } = useTheme();
  const [content, setContent] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const emojiPickerRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionStart, setMentionStart] = useState(-1);
  const mentionMenuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Close emoji picker on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    sendMessage(roomId, trimmed, 'text');
    setContent('');
    onMessageSent?.();

    // Stop typing immediately on send
    if (isTypingRef.current) {
      isTypingRef.current = false;
      emitTyping(roomId, false);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  };

  // Close mention list on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (mentionMenuRef.current && !mentionMenuRef.current.contains(e.target as Node)) {
        setShowMentions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const filteredMembers = (members || []).filter(
    (member) =>
      member.username.toLowerCase().includes(mentionFilter.toLowerCase()) ||
      member.displayName.toLowerCase().includes(mentionFilter.toLowerCase())
  );

  const displayMentions = showMentions && filteredMembers.length > 0;

  const handleSelectMention = (username: string) => {
    const textBeforeMention = content.slice(0, mentionStart);
    const textAfterMention = content.slice(mentionStart + 1 + mentionFilter.length);
    const newContent = `${textBeforeMention}@${username} ${textAfterMention}`;
    setContent(newContent);
    setShowMentions(false);

    // Refocus input
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (displayMentions) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex((prev) => (prev + 1) % filteredMembers.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex((prev) => (prev - 1 + filteredMembers.length) % filteredMembers.length);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSelectMention(filteredMembers[mentionIndex].username);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowMentions(false);
        return;
      }
    }

    if (e.key === 'Enter') {
      handleSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setContent(val);

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      emitTyping(roomId, true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      emitTyping(roomId, false);
    }, 2000);

    // Mention trigger checking
    const cursor = e.target.selectionStart || 0;
    const textBeforeCursor = val.slice(0, cursor);
    const lastAtIdx = textBeforeCursor.lastIndexOf('@');
    if (lastAtIdx !== -1 && (lastAtIdx === 0 || textBeforeCursor[lastAtIdx - 1] === ' ')) {
      const matchText = textBeforeCursor.slice(lastAtIdx + 1);
      if (!matchText.includes(' ')) {
        setShowMentions(true);
        setMentionFilter(matchText);
        setMentionStart(lastAtIdx);
        setMentionIndex(0);
        return;
      }
    }
    setShowMentions(false);
  };

  const handleEmojiClick = (emoji: string) => {
    setContent((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  return (
    <form onSubmit={handleSend} className="flex items-center gap-3 relative select-none">
      {/* Mentions Autocomplete Dropdown */}
      {displayMentions && (
        <div
          ref={mentionMenuRef}
          className="lc-mention-dropdown absolute bottom-16 left-12 w-64 max-h-48 overflow-y-auto backdrop-blur-xl rounded-2xl shadow-neon-teal p-2 z-30 custom-scrollbar flex flex-col gap-1"
          style={{
            background: 'var(--panel-bg)',
            border: '1px solid var(--panel-border)',
          }}
        >
          {filteredMembers.map((member, idx) => (
            <button
              key={member.id}
              type="button"
              onClick={() => handleSelectMention(member.username)}
              className={`flex items-center gap-3 w-full text-left px-3 py-2 rounded-xl transition-all ${
                idx === mentionIndex
                  ? 'bg-accentTeal/20 text-white border border-accentTeal/20'
                  : 'text-gray-400 hover:bg-white/[0.04] hover:text-white border border-transparent'
              }`}
            >
              {member.avatarUrl ? (
                <img src={member.avatarUrl} alt="avatar" className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className="w-6 h-6 rounded-full bg-accentTeal/10 flex items-center justify-center font-bold text-[10px] text-accentTeal uppercase flex-shrink-0">
                  {member.displayName.substring(0, 2)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate leading-tight">{member.displayName}</p>
                <p className="text-[10px] text-gray-500 truncate mt-0.5">@{member.username}</p>
              </div>
              {member.status === 'online' && (
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-[#0a0a1f] flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* File Attachment Button */}
      <button
        type="button"
        onClick={onOpenUpload}
        title="Share files"
        className={`lc-msg-input-btn p-3 rounded-xl transition-all flex-shrink-0 ${
          bubbleTheme.id === 'terminal-classic'
            ? 'bg-transparent border border-emerald-500/20 text-emerald-600 hover:text-emerald-400 hover:border-emerald-500/50'
            : 'bg-white/[0.02] border border-white/5 text-gray-400 hover:text-accentTeal hover:border-accentTeal/30'
        }`}
      >
        <Paperclip size={16} />
      </button>
 
      {/* Emoji Button */}
      <div className="relative" ref={emojiPickerRef}>
        <button
          type="button"
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          title="Insert emoji"
          className={`lc-msg-input-btn p-3 rounded-xl transition-all flex-shrink-0 ${
            bubbleTheme.id === 'terminal-classic'
              ? showEmojiPicker ? 'text-emerald-400 border border-emerald-500/50 bg-emerald-950/20' : 'bg-transparent border border-emerald-500/20 text-emerald-600 hover:text-emerald-400 hover:border-emerald-500/50'
              : showEmojiPicker ? 'text-accentTeal border border-accentTeal/30 bg-white/[0.02]' : 'bg-white/[0.02] border border-white/5 text-gray-400 hover:text-accentTeal'
          }`}
        >
          <Smile size={16} />
        </button>
 
        {/* Custom Emoji Picker Popover */}
        {showEmojiPicker && (
          <div
            className={`lc-emoji-picker absolute bottom-16 left-0 w-64 h-48 backdrop-blur-xl border rounded-2xl p-3 overflow-y-auto custom-scrollbar grid grid-cols-6 gap-2 z-30 ${
              bubbleTheme.id === 'terminal-classic'
                ? 'bg-[#030309]/95 border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.15)]'
                : ''
            }`}
            style={bubbleTheme.id !== 'terminal-classic' ? {
              background: 'var(--panel-bg)',
              border: '1px solid var(--panel-border)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            } : undefined}
          >
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleEmojiClick(emoji)}
                className={`text-xl p-1 rounded-lg transition-colors flex items-center justify-center ${
                  bubbleTheme.id === 'terminal-classic'
                    ? 'hover:bg-emerald-500/10'
                    : 'hover:bg-white/[0.08]'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
 
      {/* Terminal Prompt Prefix */}
      {bubbleTheme.id === 'terminal-classic' && (
        <span className="text-emerald-500 font-mono text-xs select-none mr-1 font-bold whitespace-nowrap">
          guest@lanchat:~$
        </span>
      )}
 
      {/* Text Input */}
      <input
        ref={inputRef}
        type="text"
        placeholder={bubbleTheme.id === 'terminal-classic' ? "enter message..." : "Type a message..."}
        value={content}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        className={`lc-msg-input flex-1 px-4 py-3 text-xs focus:outline-none transition-all ${
          bubbleTheme.id === 'terminal-classic'
            ? 'bg-transparent border border-emerald-500/20 focus:border-emerald-500/60 font-mono placeholder-emerald-800 text-emerald-400 rounded-lg'
            : 'rounded-xl focus:ring-1 focus:ring-accentTeal/10'
        }`}
        style={bubbleTheme.id !== 'terminal-classic' ? {
          backgroundColor: 'var(--input-bg)',
          borderColor: 'var(--input-border)',
          borderWidth: '1px',
          borderStyle: 'solid',
          color: 'var(--input-text)',
        } : undefined}
      />
 
      {/* Send Button */}
      <button
        type="submit"
        disabled={!content.trim()}
        className={`p-3 rounded-xl flex-shrink-0 transition-all flex items-center justify-center ${
          bubbleTheme.id === 'terminal-classic'
            ? content.trim()
              ? 'bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400 hover:scale-105'
              : 'bg-transparent text-emerald-800 border border-emerald-500/20 cursor-not-allowed'
            : content.trim()
              ? 'bg-accentTeal text-slate-900 shadow-neon-teal hover:bg-emerald-400 hover:scale-105'
              : 'bg-white/[0.02] text-gray-600 border border-white/5 cursor-not-allowed'
        }`}
      >
        <Send size={16} />
      </button>
    </form>
  );
};

export default MessageInput;
