'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  HeartIcon,
  ChatBubbleOvalLeftIcon,
  PlayIcon,
  HashtagIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import { Post } from '@/models/Post';
import { Reel } from '@/models/Reel';

interface SuggestedUser {
  _id: string;
  username: string;
  fullName?: string;
  profilePicture?: string;
  isVerified?: boolean;
  followersCount?: number;
}

interface TrendingTag {
  tag: string;
  count: number;
}

interface ExploreGridProps {
  posts: Post[];
  reels: Reel[];
  activeTab: string;
  suggestedUsers: SuggestedUser[];
  trendingHashtags: TrendingTag[];
}

export default function ExploreGrid({
  posts,
  reels,
  activeTab,
  suggestedUsers,
  trendingHashtags,
}: ExploreGridProps) {
  const router = useRouter();
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [people, setPeople] = useState(suggestedUsers);

  const handleFollow = async (userId: string) => {
    try {
      const response = await fetch(`/api/users/${userId}/follow`, { method: 'POST' });
      if (response.ok) {
        setPeople((previous) => previous.filter((person) => person._id !== userId));
      }
    } catch (error) {
      console.error('Error following user:', error);
    }
  };

  const renderPostGrid = (items: (Post | Reel)[]) => {
    if (items.length === 0) {
      return (
        <div className="col-span-full text-center py-12">
          <div className="w-24 h-24 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
            <Squares2X2Icon className="w-12 h-12 text-gray-400" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No Content Found</h3>
          <p className="text-gray-500">Follow more people to fill your explore page.</p>
        </div>
      );
    }

    return items.map((item) => {
      const isReel = 'videoUrl' in item;
      const itemId = item._id?.toString() || '';
      const isHovered = hoveredItem === itemId;

      return (
        <div
          key={itemId}
          className="relative aspect-square bg-gray-200 rounded-lg overflow-hidden cursor-pointer group"
          onMouseEnter={() => setHoveredItem(itemId)}
          onMouseLeave={() => setHoveredItem(null)}
          onClick={() => {
            router.push(isReel ? `/reels/${itemId}` : `/posts/${itemId}`);
          }}
        >
          {isReel ? (
            <>
              <video
                src={(item as Reel).videoUrl}
                className="w-full h-full object-cover"
                muted
                loop
                playsInline
              />
              <div className="absolute top-2 right-2">
                <PlayIcon className="w-5 h-5 text-white" />
              </div>
            </>
          ) : (
            <img
              src={(item as Post).images?.[0] || ''}
              alt="Post"
              className="w-full h-full object-cover"
            />
          )}

          {!isReel && (item as Post).images && (item as Post).images.length > 1 && (
            <div className="absolute top-2 right-2">
              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          )}

          {isHovered && (
            <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center space-x-6">
              <div className="flex items-center space-x-1 text-white">
                <HeartIcon className="w-5 h-5" />
                <span className="font-semibold">
                  {isReel ? (item as Reel).likesCount : (item as Post).likesCount}
                </span>
              </div>
              <div className="flex items-center space-x-1 text-white">
                <ChatBubbleOvalLeftIcon className="w-5 h-5" />
                <span className="font-semibold">
                  {isReel ? (item as Reel).commentsCount : (item as Post).commentsCount}
                </span>
              </div>
            </div>
          )}
        </div>
      );
    });
  };

  const renderPeopleGrid = () => {
    if (people.length === 0) {
      return (
        <div className="col-span-full text-center py-12 text-gray-500">
          No suggestions right now.
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {people.map((person) => (
          <div key={person._id} className="bg-white rounded-lg p-4 post-shadow text-center">
            <Link href={`/profile/${person.username}`}>
              <div className="w-16 h-16 mx-auto mb-3 bg-gray-300 rounded-full flex items-center justify-center overflow-hidden">
                {person.profilePicture ? (
                  <img
                    src={person.profilePicture}
                    alt={person.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-semibold text-gray-600">
                    {person.username.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
            </Link>
            <h3 className="font-semibold text-gray-900 truncate">{person.username}</h3>
            {person.fullName && (
              <p className="text-sm text-gray-500 truncate">{person.fullName}</p>
            )}
            <p className="text-xs text-gray-400 mb-3">
              {person.followersCount || 0} followers
            </p>
            <button
              onClick={() => handleFollow(person._id)}
              className="w-full py-1.5 bg-pink-600 text-white text-sm rounded-md hover:bg-pink-700"
            >
              Follow
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderTagsGrid = () => {
    if (trendingHashtags.length === 0) {
      return (
        <div className="col-span-full text-center py-12 text-gray-500">
          No hashtags yet. Add hashtags to your posts.
        </div>
      );
    }

    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {trendingHashtags.map((item) => (
          <div key={item.tag} className="bg-white rounded-lg p-4 post-shadow">
            <div className="flex items-center mb-2">
              <HashtagIcon className="w-5 h-5 text-pink-600 mr-2" />
              <h3 className="font-semibold text-gray-900 truncate">#{item.tag}</h3>
            </div>
            <p className="text-sm text-gray-500">{item.count} posts</p>
          </div>
        ))}
      </div>
    );
  };

  const getContent = () => {
    switch (activeTab) {
      case 'all':
        return (
          <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1 md:gap-2">
            {renderPostGrid([...posts, ...reels])}
          </div>
        );
      case 'reels':
        return (
          <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1 md:gap-2">
            {renderPostGrid(reels)}
          </div>
        );
      case 'people':
        return renderPeopleGrid();
      case 'tags':
        return renderTagsGrid();
      case 'trending':
        return (
          <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1 md:gap-2">
            {renderPostGrid(
              [...posts, ...reels].sort(
                (a, b) => (b.likesCount || 0) - (a.likesCount || 0)
              )
            )}
          </div>
        );
      default:
        return null;
    }
  };

  return <div className="mt-6">{getContent()}</div>;
}
