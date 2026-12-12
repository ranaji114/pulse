'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useParams, useRouter } from 'next/navigation';
import { XMarkIcon } from '@heroicons/react/24/outline';
import ReelPlayer from '@/components/reels/ReelPlayer';
import { Reel } from '@/models/Reel';

export default function ReelPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams<{ reelId: string }>();
  const [reel, setReel] = useState<Reel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReel = useCallback(async () => {
    if (!params?.reelId) return;

    try {
      setIsLoading(true);
      const response = await fetch(`/api/reels/${params.reelId}`);
      const data = await response.json();

      if (response.ok) {
        setReel(data.reel);
      } else {
        setError(data.message || 'Could not load this reel');
      }
    } catch (caught) {
      console.error('Error fetching reel:', caught);
      setError('Could not load this reel');
    } finally {
      setIsLoading(false);
    }
  }, [params?.reelId]);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }
    fetchReel();
  }, [session, status, router, fetchReel]);

  if (status === 'loading' || isLoading) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-white"></div>
      </div>
    );
  }

  if (!session) return null;

  if (error || !reel) {
    return (
      <div className="fixed inset-0 bg-black flex flex-col items-center justify-center text-white px-6 text-center">
        <p className="mb-4">{error || 'This reel is not available.'}</p>
        <button
          onClick={() => router.push('/reels')}
          className="px-4 py-2 bg-white text-black rounded-full font-semibold"
        >
          Back to reels
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black">
      <ReelPlayer
        reel={reel}
        isActive
        onNext={() => router.push('/reels')}
        onPrevious={() => router.push('/reels')}
        canGoNext={false}
        canGoPrevious={false}
      />
      <button
        onClick={() => router.back()}
        className="absolute top-4 left-4 z-20 p-2 bg-black/50 rounded-full text-white hover:bg-black/70"
        aria-label="Close reel"
      >
        <XMarkIcon className="w-6 h-6" />
      </button>
    </div>
  );
}
