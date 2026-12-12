'use client';

import { useSession } from 'next-auth/react';
import { useRouter, useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import ProfileHeader from '@/components/profile/ProfileHeader';
import ProfileTabs from '@/components/profile/ProfileTabs';
import { User } from '@/models/User';
import { Post } from '@/models/Post';
import { Reel } from '@/models/Reel';

export default function UserProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams<{ userId: string }>();
  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/users/${userId}`);
      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
        setPosts(data.posts || []);
        setReels(data.reels || []);
        setSavedPosts(data.savedPosts || []);
        setIsOwnProfile(data.isOwnProfile);
        setIsFollowing(data.isFollowing);
        setIsLocked(Boolean(data.isLocked));
      } else {
        setNotFound(true);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      setNotFound(true);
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
    if (params?.userId) {
      fetchProfile(params.userId);
    }
  }, [session, status, router, params?.userId, fetchProfile]);

  if (status === 'loading' || isLoading) {
    return (
      <MainLayout>
        <div className="max-w-4xl mx-auto animate-pulse">
          <div className="bg-white rounded-lg p-6 post-shadow mb-6">
            <div className="flex flex-col md:flex-row md:items-center md:space-x-8">
              <div className="w-32 h-32 md:w-40 md:h-40 rounded-full bg-gray-200 mx-auto md:mx-0"></div>
              <div className="flex-1 mt-4 md:mt-0 space-y-3">
                <div className="w-40 h-6 bg-gray-200 rounded"></div>
                <div className="w-64 h-4 bg-gray-200 rounded"></div>
                <div className="w-48 h-4 bg-gray-200 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!session) return null;

  if (notFound || !user) {
    return (
      <MainLayout>
        <div className="max-w-2xl mx-auto bg-white rounded-lg p-12 text-center post-shadow">
          <h1 className="text-xl font-semibold mb-2">User not found</h1>
          <p className="text-gray-500">This account may have been removed.</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-4xl mx-auto">
        <ProfileHeader
          user={user}
          postsCount={posts.length}
          isOwnProfile={isOwnProfile}
          initialIsFollowing={isFollowing}
          onFollowChange={(following) => {
            setIsFollowing(following);
            fetchProfile(params.userId);
          }}
        />
        <ProfileTabs
          posts={posts}
          reels={reels}
          savedPosts={savedPosts}
          isLocked={isLocked}
        />
      </div>
    </MainLayout>
  );
}
