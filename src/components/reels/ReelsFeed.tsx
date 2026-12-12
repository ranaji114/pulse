'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, PlusIcon } from '@heroicons/react/24/outline';
import ReelSlide from './ReelSlide';
import { Reel } from '@/models/Reel';

interface ReelsFeedProps {
  reels: Reel[];
}

// Full-screen, snap-scrolling reels feed. Only the active reel and its two
// neighbours load a video element, so low-end phones keep 3 decoders at most.
export default function ReelsFeed({ reels }: ReelsFeedProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem('pulse_reels_muted');
    if (stored !== null) setIsMuted(stored === '1');
  }, []);

  const toggleMute = () => {
    setIsMuted((previous) => {
      const next = !previous;
      localStorage.setItem('pulse_reels_muted', next ? '1' : '0');
      return next;
    });
  };

  // Active slide = the one that fills at least 60% of the screen.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const slides = Array.from(container.querySelectorAll('[data-reel-slide]'));
    const observer = new IntersectionObserver(
      (entries) => {
        let bestIndex = -1;
        let bestRatio = 0;

        entries.forEach((entry) => {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.6) return;
          const index = Number((entry.target as HTMLElement).dataset.index);
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestIndex = index;
          }
        });

        if (bestIndex >= 0) setActiveIndex(bestIndex);
      },
      { root: container, threshold: [0, 0.5, 0.6, 0.75, 1] }
    );

    slides.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [reels.length]);

  // Slow flings can outrun the observer. Recompute from scrollTop after the
  // scroll stops.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let timer: number | undefined;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const height = container.clientHeight || 1;
        const index = Math.round(container.scrollTop / height);
        setActiveIndex(Math.max(0, Math.min(reels.length - 1, index)));
      }, 130);
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
    };
  }, [reels.length]);

  return (
    <div className="fixed inset-0 z-40 bg-black">
      <div
        ref={containerRef}
        className="h-full w-full snap-y snap-mandatory overflow-y-scroll overscroll-contain"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {reels.map((reel, index) => (
          <div
            key={reel._id?.toString()}
            data-reel-slide
            data-index={index}
            className="relative h-full w-full snap-start snap-always"
          >
            <ReelSlide
              reel={reel}
              isActive={index === activeIndex}
              shouldLoad={Math.abs(index - activeIndex) <= 1}
              isMuted={isMuted}
              onToggleMute={toggleMute}
            />
          </div>
        ))}
      </div>

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between p-4">
        <button
          onClick={() => router.back()}
          className="pointer-events-auto rounded-full bg-black/40 p-2 text-white"
          aria-label="Back"
        >
          <ArrowLeftIcon className="h-6 w-6" />
        </button>
        <h1 className="text-lg font-semibold text-white drop-shadow">Reels</h1>
        <button
          onClick={() => router.push('/reels/create')}
          className="pointer-events-auto rounded-full bg-black/40 p-2 text-white"
          aria-label="Create reel"
        >
          <PlusIcon className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
