'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import MainLayout from '@/components/layout/MainLayout';
import PostCard from '@/components/feed/PostCard';
import { Post } from '@/models/Post';

export default function PostPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams<{ postId: string }>();
  const [post, setPost] = useState<Post | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPost = useCallback(async () => {
    if (!params?.postId) return;

    try {
      setIsLoading(true);
      setError('');
      const response = await fetch(`/api/posts/${params.postId}`);
      const data = await response.json();

      if (response.ok) {
        setPost({ ...data.post, isSaved: data.isSaved });
        setIsSaved(data.isSaved);
      } else {
        setError(data.message || 'Could not load this post');
      }
    } catch (caught) {
      console.error('Error fetching post:', caught);
      setError('Could not load this post');
    } finally {
      setIsLoading(false);
    }
  }, [params?.postId]);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    fetchPost();
  }, [session, status, router, fetchPost]);

  if (status === 'loading' || isLoading) {
    return (
      <MainLayout>
        <div className="max-w-xl mx-auto bg-white rounded-lg post-shadow p-4 animate-pulse">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
            <div className="w-32 h-4 bg-gray-200 rounded"></div>
          </div>
          <div className="w-full h-96 bg-gray-200 rounded"></div>
        </div>
      </MainLayout>
    );
  }

  if (!session) return null;

  if (error || !post) {
    return (
      <MainLayout>
        <div className="max-w-xl mx-auto bg-white rounded-lg p-8 text-center post-shadow">
          <h1 className="text-lg font-semibold text-gray-900 mb-2">Post not available</h1>
          <p className="text-gray-500 mb-4">{error || 'This post may have been removed.'}</p>
          <Link href="/" className="text-pink-600 font-semibold hover:underline">
            Back to home
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-xl mx-auto">
        <button
          onClick={() => router.back()}
          className="mb-4 text-sm text-gray-600 hover:text-gray-900"
        >
          ← Back
        </button>
        <PostCard post={post} initialSaved={isSaved} />
      </div>
    </MainLayout>
  );
}
