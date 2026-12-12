import { create } from 'zustand';
import { Post } from '@/models/Post';
import { ConversationView, MessageView } from '@/models/Message';
import { Notification } from '@/models/Notification';

interface AppState {
  // Posts state
  posts: Post[];
  setPosts: (posts: Post[]) => void;
  addPost: (post: Post) => void;
  updatePost: (postId: string, updates: Partial<Post>) => void;

  // Stories state
  stories: Record<string, any[]>;
  setStories: (stories: Record<string, any[]>) => void;

  // Messages state
  conversations: ConversationView[];
  setConversations: (
    value: ConversationView[] | ((previous: ConversationView[]) => ConversationView[])
  ) => void;
  activeConversation: ConversationView | null;
  setActiveConversation: (conversation: ConversationView | null) => void;
  messages: MessageView[];
  setMessages: (messages: MessageView[]) => void;
  addMessage: (message: MessageView) => void;

  // UI state
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  showCreatePost: boolean;
  setShowCreatePost: (show: boolean) => void;
  showNewMessage: boolean;
  setShowNewMessage: (show: boolean) => void;

  // Notifications state
  notifications: Notification[];
  setNotifications: (value: Notification[] | ((previous: Notification[]) => Notification[])) => void;
  unreadCount: number;
  setUnreadCount: (value: number | ((previous: number) => number)) => void;
}

export const useStore = create<AppState>((set) => ({
  // Posts state
  posts: [],
  setPosts: (posts) => set({ posts }),
  addPost: (post) => set((state) => ({ posts: [post, ...state.posts] })),
  updatePost: (postId, updates) => set((state) => ({
    posts: state.posts.map((post) =>
      post._id?.toString() === postId ? { ...post, ...updates } : post
    ),
  })),

  // Stories state
  stories: {},
  setStories: (stories) => set({ stories }),

  // Messages state
  conversations: [],
  setConversations: (value) =>
    set((state) => ({
      conversations:
        typeof value === 'function' ? value(state.conversations) : value,
    })),
  activeConversation: null,
  setActiveConversation: (conversation) => set({ activeConversation: conversation }),
  messages: [],
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),

  // UI state
  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
  showCreatePost: false,
  setShowCreatePost: (show) => set({ showCreatePost: show }),
  showNewMessage: false,
  setShowNewMessage: (show) => set({ showNewMessage: show }),

  // Notifications state
  notifications: [],
  setNotifications: (value) =>
    set((state) => ({
      notifications:
        typeof value === 'function' ? value(state.notifications) : value,
    })),
  unreadCount: 0,
  setUnreadCount: (value) =>
    set((state) => ({
      unreadCount:
        typeof value === 'function' ? value(state.unreadCount) : value,
    })),
}));
