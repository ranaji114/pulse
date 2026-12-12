'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Squares2X2Icon,
  FilmIcon,
  BookmarkIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import { Post } from '@/models/Post';
import { Reel } from '@/models/Reel';

interface ProfileTabsProps {
  posts: Post[];
  reels: Reel[];
  savedPosts: Post[];
  isLocked?: boolean;
}

export default function ProfileTabs({
  posts,
  reels,
  savedPosts,
  isLocked = false,
}: ProfileTabsProps) {
  const [activeTab, setActiveTab] = useState('posts');

  const tabs = [
    { id: 'posts', label: 'POSTS', icon: Squares2X2Icon },
    { id: 'reels', label: 'REELS', icon: FilmIcon },
    { id: 'saved', label: 'SAVED', icon: BookmarkIcon },
  ];

  const emptyState = (title: string, text: string, Icon: typeof Squares2X2Icon) => (
    <div className="text-center py-12">
      <div className="w-16 h-16 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
        <Icon className="w-8 h-8 text-gray-400" />
      </div>
      <h3 className="text-xl font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-500">{text}</p>
    </div>
  );

  const renderPostGrid = (items: Post[], emptyTitle: string, emptyText: string) => {
    if (items.length === 0) return emptyState(emptyTitle, emptyText, Squares2X2Icon);

    return (
      <div className="grid grid-cols-3 gap-1 md:gap-4">
        {items.map((post) => (
          <Link
            key={post._id?.toString()}
            href={`/posts/${post._id?.toString()}`}
            className="aspect-square bg-gray-200 rounded-lg overflow-hidden hover:opacity-75 transition-opacity"
          >
            {post.images && post.images.length > 0 ? (
              <img className="w-full h-full object-cover" src={post.images[0]} alt="Post" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-gray-400">No Image</span>
              </div>
            )}
          </Link>
        ))}
      </div>
    );
  };

  const renderContent = () => {
    if (isLocked) {
      return (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-200 rounded-full flex items-center justify-center">
            <LockClosedIcon className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">This account is private</h3>
          <p className="text-gray-500">Follow this account to see their posts and reels.</p>
        </div>
      );
    }

    switch (activeTab) {
      case 'posts':
        return renderPostGrid(
          posts,
          'No Posts Yet',
          "When you share photos, they'll appear on your profile."
        );
      case 'reels':
        if (reels.length === 0) {
          return emptyState(
            'No Reels Yet',
            "When you share reels, they'll appear on your profile.",
            FilmIcon
          );
        }
        return (
          <div className="grid grid-cols-3 gap-1 md:gap-4">
            {reels.map((reel) => (
              <Link
                key={reel._id?.toString()}
                href={`/reels/${reel._id?.toString()}`}
                className="aspect-square bg-gray-900 rounded-lg overflow-hidden hover:opacity-75 transition-opacity"
              >
                <video
                  src={reel.videoUrl}
                  className="w-full h-full object-cover"
                  muted
                  loop
                  playsInline
                />
              </Link>
            ))}
          </div>
        );
      case 'saved':
        return renderPostGrid(
          savedPosts,
          'No Saved Posts',
          'Save posts you want to see again.'
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-lg post-shadow overflow-hidden">
      <div className="border-b border-gray-200">
        <nav className="flex justify-center">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isOwnSaved = tab.id === 'saved';
            if (isOwnSaved && isLocked) return null;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-gray-900 text-gray-900'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-6">{renderContent()}</div>
    </div>
  );
}
