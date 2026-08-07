import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usersAPI, roomsAPI } from '../services/api';
import { User } from '../types';
import { X, Search, Check, Users } from 'lucide-react';

export const CreateRoom: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [isGroup, setIsGroup] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await usersAPI.getAll();
        setUsers(res.data);
      } catch (err) {
        console.error('Failed to load users:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const handleToggleUser = (userId: number) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGroup && !name.trim()) {
      setError('Room name is required for group chats');
      return;
    }
    if (selectedUserIds.length === 0) {
      setError('Select at least one member to add');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await roomsAPI.create({
        name: isGroup ? name.trim() : 'Direct Chat',
        isGroup,
        memberIds: selectedUserIds,
      });
      const room = res.data;
      navigate(`/rooms/${room.id}`);
    } catch (err: any) {
      console.error('Failed to create room:', err);
      setError(err.response?.data?.error || 'Failed to create room. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = users.filter((user) =>
    user.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 select-none">
      <div className="bg-[#121235]/95 border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-2 text-accentTeal">
            <Users size={20} />
            <h3 className="text-lg font-bold text-white">Create Chat Room</h3>
          </div>
          <button
            onClick={() => navigate('/')}
            className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleCreate} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs">
              {error}
            </div>
          )}

          {/* Group Toggle */}
          <div className="flex bg-white/5 p-1 rounded-xl border border-white/5">
            <button
              type="button"
              onClick={() => {
                setIsGroup(true);
                setError(null);
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
                isGroup ? 'bg-accentTeal text-slate-900 shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              Group Channel
            </button>
            <button
              type="button"
              onClick={() => {
                setIsGroup(false);
                setError(null);
                setName(''); // DMs don't need group titles
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
                !isGroup ? 'bg-accentTeal text-slate-900 shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              Direct Message
            </button>
          </div>

          {/* Room Name (if group) */}
          {isGroup && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-400">Room Name</label>
              <input
                type="text"
                placeholder="Enter group name..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-accentTeal/50 transition-all text-white placeholder-gray-500"
              />
            </div>
          )}

          {/* Members Selection List */}
          <div className="space-y-3 flex flex-col max-h-[300px]">
            <label className="text-xs font-semibold text-gray-400">
              {isGroup ? 'Select Members to Add' : 'Select User'}
            </label>

            {/* User search bar */}
            <div className="relative flex-shrink-0">
              <Search className="absolute left-3 top-2.5 text-gray-500" size={16} />
              <input
                type="text"
                placeholder="Search network users..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:border-accentTeal/50 transition-all text-white placeholder-gray-500"
              />
            </div>

            {/* List scroll panel */}
            <div className="flex-1 overflow-y-auto border border-white/10 rounded-xl divide-y divide-white/5 bg-slate-900/35 custom-scrollbar">
              {loading ? (
                <div className="p-4 flex items-center justify-center text-gray-500 text-xs">
                  Loading users...
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-4 text-center text-gray-500 text-xs">
                  No users found
                </div>
              ) : (
                filteredUsers.map((user) => {
                  const isSelected = selectedUserIds.includes(user.id);
                  return (
                    <div
                      key={user.id}
                      onClick={() => {
                        if (isGroup) {
                          handleToggleUser(user.id);
                        } else {
                          // For DMs, only select one user
                          setSelectedUserIds([user.id]);
                        }
                      }}
                      className="flex items-center justify-between p-3 hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt="avatar" className="w-8 h-8 rounded-full object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center font-bold text-xs text-accentTeal uppercase">
                            {user.displayName.substring(0, 2)}
                          </div>
                        )}
                        <div>
                          <h6 className="text-xs font-semibold text-white">{user.displayName}</h6>
                          <span className="text-[10px] text-gray-500">@{user.username}</span>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-accentTeal border-accentTeal text-slate-900'
                            : 'border-white/20'
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </form>

        {/* Footer actions */}
        <div className="p-4 border-t border-white/10 flex gap-3 bg-white/5">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex-1 py-2.5 px-4 border border-white/15 hover:border-white/20 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={submitting}
            className="flex-1 py-2.5 px-4 bg-accentTeal hover:bg-emerald-400 text-slate-900 font-bold rounded-xl text-sm transition-colors shadow-lg hover:shadow-accentTeal/10 flex items-center justify-center"
          >
            {submitting ? 'Creating...' : 'Create Chat Room'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateRoom;
