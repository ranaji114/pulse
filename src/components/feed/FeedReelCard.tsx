'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { HeartIcon, ChatBubbleOvalLeftIcon, PlayIcon } from '@heroicons/react/24/outline';
import { HeartIcon as HeartIconSolid } from '@heroicons/react/24/solid';
import { Reel } from '@/models/Reel';

interface FeedReelCardProps {
  reel: Reel;
}

// A reel inside the home feed. Video plays muted only while it is on screen.
// Tapping the video pauses or resumes it. The comment icon opens the full
// reel page.
export default function FeedReelCard({ reel }: FeedReelCardProps) {
  const { data: session } = useSession();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLiked, setIsLiked] = useState(
    (reel.likes || []).some((like) => like.toString() === session?.user?.id)
  );
  const [likesCount, setLikesCount] = useState(reel.likesCount);

  useEffect(() => {
    if (!session?.user?.id) return;
    setIsLiked((reel.likes || []).some((like) => like.toString() === session.user.id));
  }, [session?.user?.id, reel.likes]);

  // Play only in the viewport, so the feed stays light.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            video.play().then(() => setIsPlaying(true)).catch(() => undefined);
          } else if (!video.paused) {
            video.pause();
            setIsPlaying(false);
          }
        });
      },
      { threshold: [0, 0.6, 1] }
    );

    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) {
        video.pause();
        setIsPlaying(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => undefined);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleLike = async () => {
    const next = !isLiked;
    setIsLiked(next);
    setLikesCount((count) => Math.max(0, count + (next ? 1 : -1)));

    try {
      const response = await fetch(`/api/reels/${reel._id}/like`, { method: 'POST' });
      if (response.ok) {
        const data = await response.json();
        setIsLiked(data.isLiked);
        setLikesCount(data.likesCount);
      } else {
        throw new Error('Like failed');
      }
    } catch (error) {
      console.error('Error liking reel:', error);
      setIsLiked(!next);
      setLikesCount((count) => Math.max(0, count - (next ? 1 : -1)));
    }
  };

  return (
    <div className="overflow-hidden rounded-lg bg-white post-shadow">
      {/* Header */}
      <div className="flex items-center justify-between p-4">
        <Link href={`/profile/${reel.userId}`} className="flex items-center space-x-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-gray-300">
            {reel.user?.profilePicture ? (
              <img
                src={reel.user.profilePicture}
                alt={reel.user.username}
                className="h-full w-full object-cover"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <span className="text-sm font-semibold text-gray-600">
                {reel.user?.username?.charAt(0).toUpperCase() || 'U'}
              </span>
            )}
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 hover:underline">
              {reel.user?.username || 'user'}
            </h3>
            <p className="text-xs text-gray-500">Reel</p>
          </div>
        </Link>

        <Link
          href={`/reels/${reel._id}`}
          className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700"
        >
          View reel
        </Link>
      </div>

      {/* Video */}
      <div className="relative bg-black">
        <video
          ref={videoRef}
          src={reel.videoUrl}
          poster={reel.thumbnailUrl || undefined}
          className="h-96 w-full object-cover"
          loop
          muted
          playsInline
          preload="metadata"
          onClick={togglePlay}
        />

        {!isPlaying && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="rounded-full bg-black/40 p-4 text-white">
              <PlayIcon className="h-10 w-10" />
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="p-4">
        <div className="mb-3 flex items-center space-x-4">
          <button
            onClick={toggleLike}
            className={`flex items-center space-x-1 transition-colors ${
              isLiked ? 'text-red-500' : 'text-gray-700 hover:text-gray-900'
            }`}
            aria-label={isLiked ? 'Unlike reel' : 'Like reel'}
          >
            {isLiked ? (
              <HeartIconSolid className="h-6 w-6" />
            ) : (
              <HeartIcon className="h-6 w-6" />
            )}
            <span className="text-sm">{likesCount}</span>
          </button>

          <Link
            href={`/reels/${reel._id}`}
            className="flex items-center space-x-1 text-gray-700 hover:text-gray-900"
            aria-label="Comments"
          >
            <ChatBubbleOvalLeftIcon className="h-6 w-6" />
            <span className="text-sm">{reel.commentsCount}</span>
          </Link>
        </div>

        {reel.caption && (
          <p className="text-sm text-gray-900">
            <span className="mr-2 font-semibold">{reel.user?.username || 'user'}</span>
            {reel.caption}
          </p>
        )}
      </div>
    </div>
  );
}
