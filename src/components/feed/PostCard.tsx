'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import {
  HeartIcon,
  ChatBubbleOvalLeftIcon,
  PaperAirplaneIcon,
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import {
  HeartIcon as HeartIconSolid,
  BookmarkIcon as BookmarkIconSolid,
} from '@heroicons/react/24/solid';
import { Post } from '@/models/Post';
import { useStore } from '@/store/useStore';

interface PostCardProps {
  post: Post;
  initialSaved?: boolean;
}

interface CommentItem {
  _id: string;
  content: string;
  createdAt: string;
  user?: {
    username: string;
    profilePicture?: string;
  };
}

export default function PostCard({ post, initialSaved = false }: PostCardProps) {
  const { data: session } = useSession();
  const { updatePost } = useStore();
  const [isLiked, setIsLiked] = useState(
    post.likes.some((like) => like.toString() === session?.user?.id)
  );
  const [isSaved, setIsSaved] = useState(initialSaved || Boolean(post.isSaved));
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [comment, setComment] = useState('');
  const [commentsCount, setCommentsCount] = useState(post.commentsCount);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const fetchComments = useCallback(async () => {
    try {
      setIsLoadingComments(true);
      const response = await fetch(`/api/posts/${post._id}/comments`);
      if (response.ok) {
        const data = await response.json();
        setComments([...(data.comments || [])].reverse());
      }
    } catch (error) {
      console.error('Error loading comments:', error);
    } finally {
      setIsLoadingComments(false);
    }
  }, [post._id]);

  useEffect(() => {
    if (showComments && comments.length === 0) {
      fetchComments();
    }
  }, [showComments, comments.length, fetchComments]);

  const handleLike = async () => {
    try {
      const response = await fetch(`/api/posts/${post._id}/like`, { method: 'POST' });
      if (response.ok) {
        const data = await response.json();
        setIsLiked(data.isLiked);
        updatePost(post._id!.toString(), {
          likes: data.likes,
          likesCount: data.likesCount,
        });
      }
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const handleSave = async () => {
    try {
      const response = await fetch(`/api/posts/${post._id}/save`, { method: 'POST' });
      if (response.ok) {
        const data = await response.json();
        setIsSaved(data.isSaved);
      }
    } catch (error) {
      console.error('Error saving post:', error);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/posts/${post._id?.toString()}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: 'Pulse post', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error('Error sharing post:', error);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;

    setIsSubmittingComment(true);
    try {
      const response = await fetch(`/api/posts/${post._id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: comment }),
      });

      if (response.ok) {
        const data = await response.json();
        setComments((previous) => [...previous, data.comment]);
        setCommentsCount((previous) => previous + 1);
        setComment('');
      }
    } catch (error) {
      console.error('Error posting comment:', error);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const images = post.images || [];
  const currentImage = images[imageIndex];

  return (
    <div className="bg-white rounded-lg post-shadow overflow-hidden">
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center space-x-3">
          <Link href={`/profile/${post.userId}`}>
            <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
              {post.user?.profilePicture ? (
                <img
                  className="w-full h-full object-cover"
                  src={post.user.profilePicture}
                  alt={post.user.username}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className="text-sm font-semibold text-gray-600">
                  {post.user?.username?.charAt(0).toUpperCase() || 'U'}
                </span>
              )}
            </div>
          </Link>
          <div>
            <Link href={`/profile/${post.userId}`}>
              <h3 className="font-semibold text-gray-900 hover:underline">
                {post.user?.username || 'user'}
              </h3>
            </Link>
            {post.location && <p className="text-sm text-gray-500">{post.location}</p>}
          </div>
        </div>
      </div>

      {images.length > 0 && (
        <div className="relative">
          <img
            className="w-full h-96 object-cover"
            src={currentImage}
            alt="Post content"
            loading="lazy"
            decoding="async"
          />
          {images.length > 1 && (
            <>
              <button
                onClick={() => setImageIndex((index) => Math.max(0, index - 1))}
                disabled={imageIndex === 0}
                className="absolute left-2 top-1/2 -translate-y-1/2 p-1 bg-black/50 text-white rounded-full disabled:opacity-30"
                aria-label="Previous image"
              >
                <ChevronLeftIcon className="w-5 h-5" />
              </button>
              <button
                onClick={() =>
                  setImageIndex((index) => Math.min(images.length - 1, index + 1))
                }
                disabled={imageIndex === images.length - 1}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 bg-black/50 text-white rounded-full disabled:opacity-30"
                aria-label="Next image"
              >
                <ChevronRightIcon className="w-5 h-5" />
              </button>
              <div className="absolute top-4 right-4 bg-black/50 text-white px-2 py-1 rounded-full text-sm">
                {imageIndex + 1}/{images.length}
              </div>
            </>
          )}
        </div>
      )}

      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleLike}
              className={`transition-colors ${
                isLiked ? 'text-red-500' : 'text-gray-700 hover:text-gray-900'
              }`}
              aria-label={isLiked ? 'Unlike post' : 'Like post'}
            >
              {isLiked ? (
                <HeartIconSolid className="w-6 h-6" />
              ) : (
                <HeartIcon className="w-6 h-6" />
              )}
            </button>
            <button
              onClick={() => setShowComments(!showComments)}
              className="text-gray-700 hover:text-gray-900"
              aria-label="Comments"
            >
              <ChatBubbleOvalLeftIcon className="w-6 h-6" />
            </button>
            <button
              onClick={handleShare}
              className="text-gray-700 hover:text-gray-900"
              aria-label="Share post"
            >
              <PaperAirplaneIcon className="w-6 h-6" />
            </button>
            {copied && <span className="text-xs text-gray-500">Link copied</span>}
          </div>
          <button
            onClick={handleSave}
            className={`transition-colors ${
              isSaved ? 'text-gray-900' : 'text-gray-700 hover:text-gray-900'
            }`}
            aria-label={isSaved ? 'Remove from saved' : 'Save post'}
          >
            {isSaved ? (
              <BookmarkIconSolid className="w-6 h-6" />
            ) : (
              <BookmarkIcon className="w-6 h-6" />
            )}
          </button>
        </div>

        {post.likesCount > 0 && (
          <p className="font-semibold text-gray-900 mb-2">
            {post.likesCount} {post.likesCount === 1 ? 'like' : 'likes'}
          </p>
        )}

        {post.caption && (
          <div className="mb-2">
            <span className="font-semibold text-gray-900 mr-2">
              {post.user?.username || 'user'}
            </span>
            <span className="text-gray-900">{post.caption}</span>
          </div>
        )}

        {commentsCount > 0 && (
          <button
            onClick={() => setShowComments(!showComments)}
            className="text-gray-500 text-sm mb-2 hover:underline"
          >
            {showComments ? 'Hide comments' : `View all ${commentsCount} comments`}
          </button>
        )}

        <p className="text-gray-400 text-xs uppercase">
          {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
        </p>

        {showComments && (
          <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
            {isLoadingComments ? (
              <p className="text-sm text-gray-500">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="text-sm text-gray-500">No comments yet. Start the conversation.</p>
            ) : (
              comments.map((item) => (
                <div key={item._id} className="flex items-start space-x-2">
                  <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {item.user?.profilePicture ? (
                      <img
                        src={item.user.profilePicture}
                        alt={item.user.username}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="text-xs font-semibold text-gray-600">
                        {item.user?.username?.charAt(0).toUpperCase() || 'U'}
                      </span>
                    )}
                  </div>
                  <div className="text-sm">
                    <span className="font-semibold text-gray-900 mr-2">
                      {item.user?.username || 'user'}
                    </span>
                    <span className="text-gray-800">{item.content}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        <form onSubmit={handleComment} className="mt-3 pt-3 border-t border-gray-100">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {session?.user?.image ? (
                <img
                  className="w-8 h-8 rounded-full object-cover"
                  src={session.user.image}
                  alt=""
                />
              ) : (
                <span className="text-xs font-semibold text-gray-600">
                  {session?.user?.name?.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <input
              type="text"
              placeholder="Add a comment..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="flex-1 text-sm border-none outline-none placeholder-gray-400"
            />
            {comment.trim() && (
              <button
                type="submit"
                disabled={isSubmittingComment}
                className="text-pink-600 font-semibold text-sm hover:text-pink-700 disabled:opacity-50"
              >
                Post
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
