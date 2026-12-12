'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  HeartIcon,
  ChatBubbleOvalLeftIcon,
  PaperAirplaneIcon,
  BookmarkIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  PlayIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import {
  HeartIcon as HeartIconSolid,
  BookmarkIcon as BookmarkIconSolid,
} from '@heroicons/react/24/solid';
import { Reel } from '@/models/Reel';

interface ReelSlideProps {
  reel: Reel;
  isActive: boolean;
  shouldLoad: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
}

interface ReelCommentItem {
  _id: string;
  content: string;
  user?: {
    username: string;
    profilePicture?: string;
  };
}

export default function ReelSlide({
  reel,
  isActive,
  shouldLoad,
  isMuted,
  onToggleMute,
}: ReelSlideProps) {
  const { data: session } = useSession();
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const lastTap = useRef(0);
  const tapTimer = useRef<number | null>(null);
  const lastProgress = useRef(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLiked, setIsLiked] = useState(
    (reel.likes || []).some((like) => like.toString() === session?.user?.id)
  );
  const [likesCount, setLikesCount] = useState(reel.likesCount);
  const [isSaved, setIsSaved] = useState(false);
  const [showHeart, setShowHeart] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<ReelCommentItem[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [commentsCount, setCommentsCount] = useState(reel.commentsCount);

  // Keep the like state right after the session loads.
  useEffect(() => {
    if (!session?.user?.id) return;
    setIsLiked((reel.likes || []).some((like) => like.toString() === session.user.id));
  }, [session?.user?.id, reel.likes]);

  // Autoplay the active reel, pause all others.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActive && !showComments) {
      const play = video.play();
      if (play) {
        play.then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [isActive, shouldLoad, showComments]);

  // Mute state is shared across all reels.
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = isMuted;
  }, [isMuted, shouldLoad]);

  // Stop playback when the tab or WebView goes to the background.
  useEffect(() => {
    const onVisibility = () => {
      const video = videoRef.current;
      if (!video) return;
      if (document.hidden) {
        video.pause();
      } else if (isActive && !showComments) {
        video.play().catch(() => undefined);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isActive, showComments]);

  // Load comments the first time the sheet opens.
  useEffect(() => {
    if (!showComments || comments.length > 0) return;

    let isMounted = true;
    setIsLoadingComments(true);

    fetch(`/api/reels/${reel._id}/comments`)
      .then((response) => (response.ok ? response.json() : { comments: [] }))
      .then((data) => {
        if (isMounted) setComments(data.comments || []);
      })
      .catch((error) => console.error('Error loading reel comments:', error))
      .finally(() => {
        if (isMounted) setIsLoadingComments(false);
      });

    return () => {
      isMounted = false;
    };
  }, [showComments, comments.length, reel._id]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !video.duration) return;

    // Throttle writes to ~100ms and use transform (no layout, no re-render).
    const now = performance.now();
    if (now - lastProgress.current < 100) return;
    lastProgress.current = now;

    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${Math.min(1, video.currentTime / video.duration)})`;
    }
  };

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

  // Single tap = play/pause. Double tap = like. Wait 260ms so a double tap
  // does not pause the video.
  const handleTap = () => {
    const now = Date.now();

    if (now - lastTap.current < 300) {
      if (tapTimer.current) {
        window.clearTimeout(tapTimer.current);
        tapTimer.current = null;
      }
      lastTap.current = 0;
      setShowHeart(true);
      window.setTimeout(() => setShowHeart(false), 650);
      void toggleLike();
      return;
    }

    lastTap.current = now;
    tapTimer.current = window.setTimeout(() => {
      togglePlay();
      tapTimer.current = null;
    }, 260);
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

  const handleSave = async () => {
    try {
      const response = await fetch(`/api/reels/${reel._id}/save`, { method: 'POST' });
      if (response.ok) {
        const data = await response.json();
        setIsSaved(data.isSaved);
      }
    } catch (error) {
      console.error('Error saving reel:', error);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/reels/${reel._id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Pulse reel', url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch (error) {
      console.error('Error sharing reel:', error);
    }
  };

  const submitComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!commentText.trim()) return;

    setIsSubmittingComment(true);
    try {
      const response = await fetch(`/api/reels/${reel._id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: commentText }),
      });

      if (response.ok) {
        const data = await response.json();
        setComments((previous) => [...previous, data.comment]);
        setCommentsCount(data.commentsCount);
        setCommentText('');
      }
    } catch (error) {
      console.error('Error posting reel comment:', error);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {/* Poster shows until the video is inside the preload window. */}
      {!shouldLoad && reel.thumbnailUrl ? (
        <img
          src={reel.thumbnailUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      ) : null}

      {shouldLoad && (
        <video
          ref={videoRef}
          src={reel.videoUrl}
          poster={reel.thumbnailUrl || undefined}
          className="absolute inset-0 h-full w-full object-cover"
          loop
          muted={isMuted}
          playsInline
          preload={isActive ? 'auto' : 'metadata'}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleTimeUpdate}
        />
      )}

      {/* Tap layer: below the action rail so buttons still work. */}
      <button
        type="button"
        onClick={handleTap}
        aria-label={isPlaying ? 'Pause reel' : 'Play reel'}
        className="absolute inset-0 z-10 h-full w-full cursor-default"
      />

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 z-20 h-[3px] bg-white/25">
        <div
          ref={barRef}
          className="h-full w-full origin-left bg-white"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Paused indicator */}
      {!isPlaying && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="rounded-full bg-black/40 p-4 text-white">
            <PlayIcon className="h-10 w-10" />
          </div>
        </div>
      )}

      {/* Double-tap heart burst */}
      {showHeart && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <HeartIconSolid className="h-28 w-28 animate-ping text-red-500" />
        </div>
      )}

      {/* Bottom gradient */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-64 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

      {/* Author + caption */}
      <div className="absolute bottom-6 left-4 right-20 z-20 text-white">
        <div className="mb-2 flex items-center gap-2">
          <Link href={`/profile/${reel.userId}`} className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-gray-700">
              {reel.user?.profilePicture ? (
                <img
                  src={reel.user.profilePicture}
                  alt={reel.user.username}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className="text-xs font-semibold">
                  {reel.user?.username?.charAt(0).toUpperCase() || 'U'}
                </span>
              )}
            </span>
            <span className="text-sm font-semibold">{reel.user?.username || 'user'}</span>
          </Link>
        </div>

        {reel.caption && (
          <p className="mb-1 line-clamp-2 text-sm text-white/90">{reel.caption}</p>
        )}

        {reel.music && (
          <div className="flex items-center gap-1 text-xs text-white/80">
            <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
            <span>
              {reel.music.title} • {reel.music.artist}
            </span>
          </div>
        )}

        <p className="mt-1 text-[11px] text-white/60">
          {formatDistanceToNow(new Date(reel.createdAt), { addSuffix: true })}
        </p>
      </div>

      {/* Action rail */}
      <div className="absolute bottom-6 right-2 z-30 flex flex-col items-center gap-4 text-white">
        <button onClick={toggleLike} className="flex flex-col items-center" aria-label="Like reel">
          {isLiked ? (
            <HeartIconSolid className="h-8 w-8 text-red-500" />
          ) : (
            <HeartIcon className="h-8 w-8" />
          )}
          <span className="text-[11px]">{likesCount}</span>
        </button>

        <button
          onClick={() => setShowComments(true)}
          className="flex flex-col items-center"
          aria-label="Comments"
        >
          <ChatBubbleOvalLeftIcon className="h-8 w-8" />
          <span className="text-[11px]">{commentsCount}</span>
        </button>

        <button onClick={handleShare} className="flex flex-col items-center" aria-label="Share reel">
          <PaperAirplaneIcon className="h-8 w-8" />
          <span className="text-[11px]">{reel.sharesCount}</span>
        </button>

        <button onClick={handleSave} aria-label="Save reel">
          {isSaved ? (
            <BookmarkIconSolid className="h-8 w-8 text-yellow-400" />
          ) : (
            <BookmarkIcon className="h-8 w-8" />
          )}
        </button>

        <button onClick={onToggleMute} aria-label={isMuted ? 'Unmute' : 'Mute'}>
          {isMuted ? (
            <SpeakerXMarkIcon className="h-7 w-7" />
          ) : (
            <SpeakerWaveIcon className="h-7 w-7" />
          )}
        </button>
      </div>

      {/* Comments sheet */}
      {showComments && (
        <div className="absolute inset-0 z-40 flex items-end bg-black/50">
          <div className="max-h-[70vh] w-full overflow-y-auto rounded-t-2xl bg-white">
            <div className="sticky top-0 flex items-center justify-between border-b border-gray-200 bg-white p-4">
              <h3 className="font-semibold text-gray-900">Comments ({commentsCount})</h3>
              <button
                onClick={() => setShowComments(false)}
                className="rounded-full p-1 hover:bg-gray-100"
                aria-label="Close comments"
              >
                <XMarkIcon className="h-5 w-5 text-gray-700" />
              </button>
            </div>

            <div className="max-h-72 space-y-3 overflow-y-auto p-4">
              {isLoadingComments ? (
                <p className="text-sm text-gray-500">Loading comments...</p>
              ) : comments.length === 0 ? (
                <p className="text-center text-gray-500">No comments yet</p>
              ) : (
                comments.map((item) => (
                  <div key={item._id} className="flex items-start space-x-2">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-gray-300">
                      {item.user?.profilePicture ? (
                        <img
                          src={item.user.profilePicture}
                          alt={item.user.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-gray-600">
                          {item.user?.username?.charAt(0).toUpperCase() || 'U'}
                        </span>
                      )}
                    </div>
                    <p className="text-sm">
                      <span className="mr-2 font-semibold text-gray-900">
                        {item.user?.username || 'user'}
                      </span>
                      <span className="text-gray-800">{item.content}</span>
                    </p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={submitComment}
              className="flex items-center gap-2 border-t border-gray-200 p-3"
            >
              <input
                type="text"
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Add a comment..."
                className="flex-1 rounded-full bg-gray-100 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-pink-500"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || isSubmittingComment}
                className="px-4 py-2 text-sm font-semibold text-pink-600 disabled:opacity-40"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
