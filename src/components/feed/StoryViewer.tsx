'use client';

import { useCallback, useEffect, useState } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { formatDistanceToNow } from 'date-fns';
import { useStore } from '@/store/useStore';

interface StoryUser {
  _id: string;
  username: string;
  profilePicture?: string;
}

interface StoryViewerProps {
  users: StoryUser[];
  initialIndex: number;
  onClose: () => void;
}

const STORY_DURATION = 5000;

export default function StoryViewer({ users, initialIndex, onClose }: StoryViewerProps) {
  const { stories } = useStore();
  const [userIndex, setUserIndex] = useState(initialIndex);
  const [storyIndex, setStoryIndex] = useState(0);

  const currentUser = users[userIndex];
  const userStories = currentUser ? stories[currentUser._id] || [] : [];
  const currentStory = userStories[storyIndex];

  const goNext = useCallback(() => {
    if (storyIndex + 1 < userStories.length) {
      setStoryIndex(storyIndex + 1);
    } else if (userIndex + 1 < users.length) {
      setUserIndex(userIndex + 1);
      setStoryIndex(0);
    } else {
      onClose();
    }
  }, [storyIndex, userIndex, userStories.length, users.length, onClose]);

  const goPrevious = useCallback(() => {
    if (storyIndex > 0) {
      setStoryIndex(storyIndex - 1);
    } else if (userIndex > 0) {
      setUserIndex(userIndex - 1);
      setStoryIndex(0);
    }
  }, [storyIndex, userIndex]);

  useEffect(() => {
    if (!currentStory) return;

    fetch(`/api/stories/${currentStory._id}/view`, { method: 'POST' }).catch((error) =>
      console.error('Error marking story viewed:', error)
    );

    const timer = setTimeout(goNext, STORY_DURATION);
    return () => clearTimeout(timer);
  }, [currentStory, goNext]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrevious();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [goNext, goPrevious, onClose]);

  if (!currentStory || !currentUser) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
      {/* Progress bars */}
      <div className="absolute top-4 left-4 right-4 flex gap-1">
        {userStories.map((_: any, index: number) => (
          <div key={index} className="h-1 flex-1 bg-white bg-opacity-30 rounded">
            <div
              className={`h-full bg-white rounded ${
                index < storyIndex ? 'w-full' : index === storyIndex ? 'w-full animate-story-progress' : 'w-0'
              }`}
            />
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="absolute top-8 left-4 right-4 flex items-center justify-between text-white z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gray-600 overflow-hidden flex items-center justify-center">
            {currentUser.profilePicture ? (
              <img
                src={currentUser.profilePicture}
                alt={currentUser.username}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-semibold">
                {currentUser.username.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <p className="text-sm font-semibold">{currentUser.username}</p>
            <p className="text-xs text-gray-300">
              {formatDistanceToNow(new Date(currentStory.createdAt), { addSuffix: true })}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full">
          <XMarkIcon className="w-6 h-6" />
        </button>
      </div>

      {/* Media */}
      <div className="relative w-full max-w-md h-full max-h-[90vh] flex items-center justify-center">
        {currentStory.mediaType === 'video' ? (
          <video
            src={currentStory.media}
            autoPlay
            playsInline
            controls={false}
            className="w-full h-full object-contain"
          />
        ) : (
          <img
            src={currentStory.media}
            alt={currentStory.caption || 'Story'}
            className="w-full h-full object-contain"
          />
        )}

        {currentStory.caption && (
          <p className="absolute bottom-10 left-4 right-4 text-white text-center text-sm bg-black bg-opacity-40 rounded-lg p-2">
            {currentStory.caption}
          </p>
        )}

        {/* Tap zones */}
        <button
          onClick={goPrevious}
          className="absolute left-0 top-0 bottom-0 w-1/3"
          aria-label="Previous story"
        />
        <button
          onClick={goNext}
          className="absolute right-0 top-0 bottom-0 w-1/3"
          aria-label="Next story"
        />
      </div>
    </div>
  );
}
