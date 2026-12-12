'use client';

import { SessionProvider } from 'next-auth/react';
import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import SocketManager from '@/lib/socket';
import CallOverlay from '@/components/messaging/CallOverlay';

function SocketProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();

  useEffect(() => {
    let cancelled = false;

    if (session?.user?.id) {
      fetch('/api/socket-token')
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (!cancelled && data?.token) {
            SocketManager.getInstance().connect(data.token);
          }
        })
        .catch((error) => console.error('Error connecting socket:', error));
    }

    return () => {
      cancelled = true;
      SocketManager.getInstance().disconnect();
    };
  }, [session?.user?.id]);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <SocketProvider>
        {children}
        <CallOverlay />
      </SocketProvider>
    </SessionProvider>
  );
}
