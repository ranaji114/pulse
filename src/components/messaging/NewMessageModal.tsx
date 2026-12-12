'use client';

import { useEffect, useState } from 'react';
import { XMarkIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { useStore } from '@/store/useStore';

interface SearchUser {
  _id: string;
  username: string;
  fullName?: string;
  profilePicture?: string;
}

interface NewMessageModalProps {
  onClose: () => void;
}

export default function NewMessageModal({ onClose }: NewMessageModalProps) {
  const { setActiveConversation } = useStore();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (query.trim().length < 2) {
      setUsers([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        if (response.ok) {
          const data = await response.json();
          setUsers(data.users || []);
        }
      } catch (caught) {
        console.error('Error searching users:', caught);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const startConversation = async (userId: string) => {
    try {
      setError('');
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantIds: [userId] }),
      });

      if (response.ok) {
        const data = await response.json();
        setActiveConversation(data.conversation);
        onClose();
      } else {
        setError('Could not start the chat. Try again.');
      }
    } catch (caught) {
      console.error('Error creating conversation:', caught);
      setError('Could not start the chat. Try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-60 flex items-center justify-center px-4">
      <div className="bg-white rounded-lg w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="font-semibold text-lg">New message</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full" aria-label="Close">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-gray-100">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search people"
              className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-lg outline-none focus:bg-white focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {error && <p className="p-4 text-sm text-red-600">{error}</p>}

          {isLoading && <p className="p-4 text-sm text-gray-500">Searching...</p>}

          {!isLoading && query.trim().length >= 2 && users.length === 0 && (
            <p className="p-4 text-sm text-gray-500">No users found</p>
          )}

          {!isLoading && query.trim().length < 2 && (
            <p className="p-4 text-sm text-gray-500">Type a name or username to search.</p>
          )}

          {users.map((user) => (
            <button
              key={user._id}
              onClick={() => startConversation(user._id)}
              className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 text-left"
            >
              <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
                {user.profilePicture ? (
                  <img src={user.profilePicture} alt={user.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-sm font-semibold text-gray-600">
                    {user.username.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{user.username}</p>
                {user.fullName && <p className="text-xs text-gray-500 truncate">{user.fullName}</p>}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
