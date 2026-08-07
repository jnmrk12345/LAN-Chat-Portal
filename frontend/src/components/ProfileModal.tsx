import React, { useState, useEffect, useRef } from 'react';
import {
  X, Camera, User, Mail, Lock, Eye, EyeOff, Save,
  CheckCircle, AlertCircle, Loader2, KeyRound, AtSign,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usersAPI } from '../services/api';
import ConfirmDialog, { useConfirm } from './ConfirmDialog';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type AlertState = { type: 'success' | 'error'; message: string } | null;

const ProfileModal: React.FC<ProfileModalProps> = ({ isOpen, onClose }) => {
  const { user, updateUser } = useAuth();

  // Form state
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  // Password section
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // Avatar state
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // UI state
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<AlertState>(null);
  const { confirmState, askConfirm } = useConfirm();

  // Populate fields when modal opens
  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(user.displayName || '');
      setUsername(user.username || '');
      setEmail(user.email || '');
      setAvatarPreview(null);
      setShowPasswordSection(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setAlert(null);
    }
  }, [isOpen, user]);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const handleAvatarClick = () => fileInputRef.current?.click();

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Local preview immediately
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    // Upload
    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await usersAPI.uploadAvatar(formData);
      updateUser({ ...user, ...res.data });
      setAlert({ type: 'success', message: 'Avatar updated!' });
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to upload avatar';
      setAlert({ type: 'error', message: msg });
      setAvatarPreview(null);
    } finally {
      setAvatarUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = () => {
    setAlert(null);

    // Client-side validation
    if (!displayName.trim()) {
      setAlert({ type: 'error', message: 'Display name cannot be empty.' });
      return;
    }
    if (username.trim().length < 3) {
      setAlert({ type: 'error', message: 'Username must be at least 3 characters.' });
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      setAlert({ type: 'error', message: 'Username can only contain letters, numbers, and underscores.' });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setAlert({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (showPasswordSection) {
      if (!currentPassword) {
        setAlert({ type: 'error', message: 'Please enter your current password.' });
        return;
      }
      if (newPassword.length < 6) {
        setAlert({ type: 'error', message: 'New password must be at least 6 characters.' });
        return;
      }
      if (newPassword !== confirmPassword) {
        setAlert({ type: 'error', message: 'New passwords do not match.' });
        return;
      }
    }

    const changes: string[] = [];
    if (displayName.trim() !== (user?.displayName || '')) changes.push('Display name');
    if (username.trim() !== (user?.username || '')) changes.push('Username');
    if (email.trim() !== (user?.email || '')) changes.push('Email');
    if (showPasswordSection && currentPassword && newPassword) changes.push('Password');

    const summary = changes.length > 0
      ? `The following will be updated: ${changes.join(', ')}.`
      : 'No changes were detected.';

    askConfirm({
      title: 'Save Profile Changes',
      message: summary + ' Do you want to proceed?',
      confirmLabel: 'Save Changes',
      variant: 'info',
      onConfirm: async () => {
        setSaving(true);
        try {
          // Update profile details
          const profileRes = await usersAPI.updateProfile({
            displayName: displayName.trim(),
            username: username.trim(),
            email: email.trim(),
          });
          updateUser({ ...user!, ...profileRes.data });

          // Update password if section is open and filled
          if (showPasswordSection && currentPassword && newPassword) {
            await usersAPI.changePassword({ currentPassword, newPassword });
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setShowPasswordSection(false);
          }

          setAlert({ type: 'success', message: 'Profile updated successfully!' });
        } catch (err: any) {
          const msg = err?.response?.data?.error || 'Failed to save changes. Please try again.';
          setAlert({ type: 'error', message: msg });
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const currentAvatarSrc = avatarPreview || user.avatarUrl || null;
  const initials = (user.displayName || user.username || '?').substring(0, 2).toUpperCase();

  return (
    <>
      <ConfirmDialog {...confirmState} />
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: 'rgba(4,4,18,0.85)', backdropFilter: 'blur(12px)' }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        {/* Modal Card */}
        <div
          className="relative w-full max-w-md rounded-2xl overflow-hidden"
          style={{
            background: 'linear-gradient(145deg, rgba(14,14,35,0.98) 0%, rgba(8,8,22,0.99) 100%)',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 30px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(0,245,200,0.05), inset 0 1px 0 rgba(255,255,255,0.04)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-white/[0.06]">
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">Edit Profile</h2>
              <p className="text-[11px] text-gray-500 mt-0.5">Update your personal information</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl text-gray-500 hover:text-white hover:bg-white/[0.06] transition-all"
            >
              <X size={16} />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh] custom-scrollbar">

            {/* Alert Banner */}
            {alert && (
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium border ${
                  alert.type === 'success'
                    ? 'bg-accentTeal/[0.08] border-accentTeal/25 text-accentTeal'
                    : 'bg-red-500/[0.08] border-red-500/25 text-red-400'
                }`}
              >
                {alert.type === 'success'
                  ? <CheckCircle size={15} className="flex-shrink-0" />
                  : <AlertCircle size={15} className="flex-shrink-0" />}
                {alert.message}
              </div>
            )}

            {/* Avatar Section */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative group cursor-pointer" onClick={handleAvatarClick}>
                {/* Avatar circle */}
                <div className="w-24 h-24 rounded-full overflow-hidden ring-2 ring-white/10 group-hover:ring-accentTeal/40 transition-all shadow-lg">
                  {currentAvatarSrc ? (
                    <img
                      src={currentAvatarSrc}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-cyberPurple via-cyberBlue to-accentTeal flex items-center justify-center font-extrabold text-xl text-white">
                      {initials}
                    </div>
                  )}
                </div>

                {/* Hover overlay */}
                <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-all flex flex-col items-center justify-center gap-1">
                  {avatarUploading
                    ? <Loader2 size={20} className="text-white animate-spin" />
                    : <Camera size={18} className="text-white" />}
                  {!avatarUploading && (
                    <span className="text-white text-[9px] font-bold uppercase tracking-wider">Change</span>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-gray-500">Click avatar to change photo</p>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>

            {/* Profile Fields */}
            <div className="space-y-4">
              {/* Display Name */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Display Name
                </label>
                <div className="relative">
                  <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                    className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                  />
                </div>
              </div>

              {/* Username */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <AtSign size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="your_username"
                    className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                  />
                </div>
                <p className="text-[10px] text-gray-600 mt-1">Letters, numbers, and underscores only</p>
              </div>

              {/* Email */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Password Section Toggle */}
            <div>
              <button
                onClick={() => setShowPasswordSection((v) => !v)}
                className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                  showPasswordSection
                    ? 'bg-accentTeal/[0.08] border-accentTeal/30 text-accentTeal'
                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white hover:border-white/20 hover:bg-white/[0.05]'
                }`}
              >
                <KeyRound size={14} />
                {showPasswordSection ? 'Cancel Password Change' : 'Change Password'}
              </button>

              {showPasswordSection && (
                <div className="mt-4 space-y-3 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  {/* Current Password */}
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                      Current Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-10 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                      >
                        {showCurrentPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full pl-9 pr-10 py-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-accentTeal/50 focus:ring-1 focus:ring-accentTeal/20 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                      >
                        {showNewPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                      <input
                        type={showConfirmPw ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className={`w-full pl-9 pr-10 py-2.5 bg-white/[0.04] border rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:ring-1 transition-all ${
                          confirmPassword && confirmPassword !== newPassword
                            ? 'border-red-500/50 focus:border-red-500/50 focus:ring-red-500/20'
                            : 'border-white/10 focus:border-accentTeal/50 focus:ring-accentTeal/20'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                      >
                        {showConfirmPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    {confirmPassword && confirmPassword !== newPassword && (
                      <p className="text-[10px] text-red-400 mt-1">Passwords do not match</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-white/[0.06] flex items-center justify-end gap-3 bg-white/[0.01]">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-gray-400 hover:text-white hover:bg-white/[0.05] rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || avatarUploading}
              className="flex items-center gap-2 px-5 py-2 bg-accentTeal/[0.12] hover:bg-accentTeal/[0.2] border border-accentTeal/30 hover:border-accentTeal/50 text-accentTeal rounded-xl text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_20px_rgba(0,245,200,0.08)]"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default ProfileModal;
