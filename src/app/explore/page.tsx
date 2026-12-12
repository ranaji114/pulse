'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import ExploreGrid from '@/components/explore/ExploreGrid';
import ExploreTabs from '@/components/explore/ExploreTabs';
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

export default function ExplorePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('all');
  const [posts, setPosts] = useState<Post[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<SuggestedUser[]>([]);
  const [trendingHashtags, setTrendingHashtags] = useState<TrendingTag[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchExploreContent = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      const response = await fetch('/api/explore');
      if (response.ok) {
        const data = await response.json();
        setPosts(data.posts);
        setReels(data.reels);
        setSuggestedUsers(data.suggestedUsers || []);
        setTrendingHashtags(data.trendingHashtags || []);
      } else {
        setError('Could not load explore');
      }
    } catch (caught) {
      console.error('Error fetching explore content:', caught);
      setError('Could not load explore');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    fetchExploreContent();
  }, [session, status, router, fetchExploreContent]);

  if (status === 'loading' || isLoading) {
    return (
      <MainLayout>
        <div className="max-w-6xl mx-auto">
          <div className="h-8 w-40 bg-gray-200 rounded animate-pulse mb-4"></div>
          <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {[...Array(12)].map((_, i) => (
              <div key={i} className="aspect-square bg-gray-200 rounded animate-pulse"></div>
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!session) return null;

  return (
    <MainLayout>
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Explore</h1>
          <ExploreTabs activeTab={activeTab} onTabChange={setActiveTab} />
        </div>

        {error && (
          <p className="mb-4 text-sm text-red-600">
            {error}{' '}
            <button onClick={fetchExploreContent} className="underline font-medium">
              Try again
            </button>
          </p>
        )}

        <ExploreGrid
          posts={posts}
          reels={reels}
          activeTab={activeTab}
          suggestedUsers={suggestedUsers}
          trendingHashtags={trendingHashtags}
        />
      </div>
    </MainLayout>
  );
}
