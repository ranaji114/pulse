'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ReelsFeed from '@/components/reels/ReelsFeed';
import { Reel } from '@/models/Reel';

export default function ReelsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [reels, setReels] = useState<Reel[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session) {
      router.push('/auth/signin');
      return;
    }

    let isMounted = true;
    fetch('/api/reels')
      .then((response) => (response.ok ? response.json() : { reels: [] }))
      .then((data) => {
        if (isMounted) setReels(data.reels || []);
      })
      .catch((error) => console.error('Error fetching reels:', error))
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [session, status, router]);

  if (status === 'loading' || isLoading) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-white" />
      </div>
    );
  }

  if (!session) return null;

  if (reels.length === 0) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-black">
        <div className="px-6 text-center text-white">
          <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-gray-800">
            <svg className="h-12 w-12" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <h3 className="mb-2 text-xl font-semibold">No Reels Yet</h3>
          <p className="mb-4 text-gray-400">
            Public reels from everyone show here. Create the first one.
          </p>
          <button
            onClick={() => router.push('/reels/create')}
            className="rounded-full bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-2 font-semibold text-white hover:opacity-90"
          >
            Create Reel
          </button>
        </div>
      </div>
    );
  }

  return <ReelsFeed reels={reels} />;
}
