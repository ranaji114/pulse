'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { formatDistanceToNow } from 'date-fns';
import {
  PhoneIcon,
  VideoCameraIcon,
  PaperAirplaneIcon,
  PhotoIcon,
  FaceSmileIcon,
  ArrowLeftIcon,
  MicrophoneIcon,
} from '@heroicons/react/24/outline';
import { useStore } from '@/store/useStore';
import { useCallStore } from '@/store/useCallStore';
import { MessageView } from '@/models/Message';
import SocketManager from '@/lib/socket';

// Send chat media to Cloudinary. If that fails (for example offline), fall
// back to the data URL so the message still goes out.
async function uploadChatMedia(
  dataUrl: string,
  resourceType: 'image' | 'video'
): Promise<string> {
  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, resourceType, folder: 'chat' }),
    });

    if (!response.ok) return dataUrl;

    const data = await response.json();
    return typeof data.url === 'string' ? data.url : dataUrl;
  } catch (error) {
    console.error('Error uploading chat media:', error);
    return dataUrl;
  }
}

function resizeChatImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);

    image.onload = () => {
      const maxSize = 1080;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);

      const context = canvas.getContext('2d');
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read image'));
        return;
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };

    image.src = url;
  });
}

export default function ChatWindow() {
  const { data: session } = useSession();
  const {
    activeConversation,
    setActiveConversation,
    conversations,
    messages,
    setMessages,
    addMessage,
    setConversations,
  } = useStore();
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const isTypingRef = useRef(false);
  const recordingTimerRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const conversationId = activeConversation?._id?.toString();

  const otherParticipant = activeConversation?.participants.find(
    (participant) => participant._id?.toString() !== session?.user?.id
  );

  const markAsRead = useCallback((messageId: string) => {
    SocketManager.getInstance().getSocket()?.emit('mark_as_read', { messageId });
  }, []);

  const handleNewMessage = useCallback(
    (message: MessageView) => {
      if (message.conversationId?.toString() !== conversationId) return;

      addMessage(message);

      if (message.senderId?.toString() !== session?.user?.id && message._id) {
        markAsRead(message._id.toString());
      }
    },
    [conversationId, addMessage, session?.user?.id, markAsRead]
  );

  const handleUserTyping = useCallback(
    ({ userId, isTyping }: { userId: string; isTyping: boolean }) => {
      if (userId === session?.user?.id) return;

      setTypingUsers((previous) => {
        if (isTyping) {
          return previous.includes(userId) ? previous : [...previous, userId];
        }
        return previous.filter((id) => id !== userId);
      });
    },
    [session?.user?.id]
  );

  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;

    try {
      setIsLoading(true);
      const response = await fetch(`/api/conversations/${conversationId}/messages`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages);

        // Opening a chat clears the unread badge, so refresh the list.
        const conversationsResponse = await fetch('/api/conversations');
        if (conversationsResponse.ok) {
          const conversationsData = await conversationsResponse.json();
          setConversations(conversationsData.conversations);
        }
      } else {
        setError('Could not load messages');
      }
    } catch (caught) {
      console.error('Error fetching messages:', caught);
      setError('Could not load messages');
    } finally {
      setIsLoading(false);
    }
  }, [conversationId, setMessages, setConversations]);

  useEffect(() => {
    if (!conversationId) return;

    fetchMessages();

    const socket = SocketManager.getInstance().getSocket();

    const joinRoom = () => {
      socket?.emit('join_conversation', conversationId);
    };

    joinRoom();
    socket?.on('connect', joinRoom);
    socket?.on('new_message', handleNewMessage);
    socket?.on('user_typing', handleUserTyping);

    return () => {
      socket?.off('connect', joinRoom);
      socket?.off('new_message', handleNewMessage);
      socket?.off('user_typing', handleUserTyping);
      socket?.emit('leave_conversation', conversationId);
    };
  }, [conversationId, fetchMessages, handleNewMessage, handleUserTyping]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newMessage.trim() || !conversationId) return;

    const socket = SocketManager.getInstance().getSocket();
    if (!socket) {
      setError('Not connected to chat server');
      return;
    }

    socket.emit('send_message', {
      conversationId,
      content: newMessage.trim(),
      messageType: 'text',
    });

    setNewMessage('');
    stopTyping();
  };

  const stopTyping = () => {
    const socket = SocketManager.getInstance().getSocket();
    if (isTypingRef.current && socket && conversationId) {
      socket.emit('typing_stop', { conversationId });
    }
    isTypingRef.current = false;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
  };

  const handleTyping = (value: string) => {
    setNewMessage(value);

    const socket = SocketManager.getInstance().getSocket();
    if (!socket || !conversationId) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('typing_start', { conversationId });
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => stopTyping(), 1200);
  };

  const addReaction = async (messageId: string, emoji: string) => {
    try {
      const response = await fetch(`/api/messages/${messageId}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(
          messages.map((message) =>
            message._id?.toString() === messageId
              ? { ...message, reactions: data.reactions }
              : message
          )
        );
      }
    } catch (caught) {
      console.error('Error adding reaction:', caught);
    }
  };

  const startCall = (type: 'voice' | 'video') => {
    if (!otherParticipant) return;
    useCallStore.getState().startCall({ otherUser: otherParticipant, callType: type });
  };

  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (event) => {
        chunks.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        sendVoiceMessage(blob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingTime(0);

      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((previous) => previous + 1);
      }, 1000);
    } catch (caught) {
      console.error('Error starting voice recording:', caught);
      setError('Cannot access microphone');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
      setMediaRecorder(null);

      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
      }
    }
  };

  const sendVoiceMessage = (audioBlob: Blob) => {
    const socket = SocketManager.getInstance().getSocket();
    if (!socket || !conversationId) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      const media = await uploadChatMedia(dataUrl, 'video');
      socket.emit('send_message', {
        conversationId,
        content: '',
        messageType: 'audio',
        media,
      });
    };
    reader.readAsDataURL(audioBlob);
  };

  const handleImageSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !conversationId) return;

    const socket = SocketManager.getInstance().getSocket();
    if (!socket) {
      setError('Not connected to chat server');
      return;
    }

    if (file.size > 8_000_000) {
      setError('Pick an image under 8 MB');
      return;
    }

    try {
      const dataUrl = await resizeChatImage(file);
      const media = await uploadChatMedia(dataUrl, 'image');
      socket.emit('send_message', {
        conversationId,
        content: '',
        messageType: 'image',
        media,
      });
    } catch (caught) {
      console.error('Error sending image:', caught);
      setError('Could not send this image');
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!activeConversation) return null;

  return (
    <>
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setActiveConversation(null)}
              className="md:hidden p-1 hover:bg-gray-100 rounded-full"
            >
              <ArrowLeftIcon className="w-5 h-5" />
            </button>

            <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
              {otherParticipant?.profilePicture ? (
                <img
                  className="w-full h-full object-cover"
                  src={otherParticipant.profilePicture}
                  alt={otherParticipant.username}
                />
              ) : (
                <span className="text-sm font-semibold text-gray-600">
                  {otherParticipant?.username?.charAt(0).toUpperCase() || 'U'}
                </span>
              )}
            </div>

            <div>
              <h3 className="font-semibold">
                {activeConversation.isGroup
                  ? activeConversation.groupName
                  : otherParticipant?.username || 'Unknown'}
              </h3>
              {otherParticipant?.isOnline && (
                <p className="text-sm text-green-500">Active now</p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => startCall('voice')}
              className="p-2 hover:bg-gray-100 rounded-full"
              aria-label="Voice call"
            >
              <PhoneIcon className="w-5 h-5" />
            </button>
            <button
              onClick={() => startCall('video')}
              className="p-2 hover:bg-gray-100 rounded-full"
              aria-label="Video call"
            >
              <VideoCameraIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && <p className="text-sm text-red-600">{error}</p>}

          {isLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-xs p-3 rounded-lg bg-gray-200 animate-pulse">
                    <div className="w-24 h-4 bg-gray-300 rounded"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <p className="text-center text-sm text-gray-500 py-8">
              No messages yet. Say hello.
            </p>
          ) : (
            <>
              {messages.map((message) => {
                const isOwn = message.senderId?.toString() === session?.user?.id;

                return (
                  <div
                    key={message._id?.toString()}
                    className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className="group max-w-xs lg:max-w-md">
                      <div
                        className={`px-4 py-2 rounded-lg ${
                          isOwn ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-900'
                        }`}
                      >
                        {message.messageType === 'audio' && message.media ? (
                          <audio controls src={message.media} className="max-w-full" />
                        ) : message.messageType === 'image' && message.media ? (
                          <img
                            src={message.media}
                            alt="Shared photo"
                            className="rounded-lg max-w-full max-h-64 object-cover"
                          />
                        ) : (
                          <p className="text-sm">{message.content}</p>
                        )}
                        <p className={`text-xs mt-1 ${isOwn ? 'text-blue-100' : 'text-gray-500'}`}>
                          {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                        </p>
                      </div>

                      <div className={`flex items-center gap-2 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                        <button
                          onClick={() => message._id && addReaction(message._id.toString(), '❤️')}
                          className="text-xs text-gray-400 hover:text-red-500"
                          aria-label="React with heart"
                        >
                          ❤️
                        </button>
                        {message.reactions?.length > 0 && (
                          <span className="text-xs text-gray-500">
                            {message.reactions.map((reaction) => reaction.emoji).join(' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {typingUsers.length > 0 && (
                <div className="flex justify-start">
                  <div className="bg-gray-200 rounded-lg px-4 py-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Message Input */}
        <div className="p-4 border-t border-gray-200">
          {isRecording ? (
            <div className="flex items-center justify-between">
              <span className="text-sm text-red-500">Recording {formatTime(recordingTime)}</span>
              <button
                onClick={stopVoiceRecording}
                className="px-4 py-2 bg-red-500 text-white rounded-full text-sm font-semibold"
              >
                Send voice note
              </button>
            </div>
          ) : (
            <form onSubmit={sendMessage} className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="p-2 hover:bg-gray-100 rounded-full"
                aria-label="Send photo"
              >
                <PhotoIcon className="w-5 h-5 text-gray-500" />
              </button>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />

              <div className="flex-1 relative">
                <input
                  type="text"
                  placeholder="Message..."
                  value={newMessage}
                  onChange={(event) => handleTyping(event.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-full outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full"
                  aria-label="Record voice note"
                >
                  {newMessage.trim() ? (
                    <FaceSmileIcon className="w-5 h-5 text-gray-500" />
                  ) : (
                    <MicrophoneIcon className="w-5 h-5 text-gray-500" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="p-2 text-blue-500 hover:bg-blue-50 rounded-full disabled:opacity-40"
              >
                <PaperAirplaneIcon className="w-5 h-5" />
              </button>
            </form>
          )}
        </div>
      </div>

    </>
  );
}
