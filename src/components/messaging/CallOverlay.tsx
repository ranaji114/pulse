'use client';

import { useEffect } from 'react';
import CallModal from './CallModal';
import { getCallManager, IncomingCall } from '@/lib/webrtc';
import { useCallStore } from '@/store/useCallStore';

// Listens for incoming calls for the whole app, not only inside a chat.
export default function CallOverlay() {
  const activeCall = useCallStore((state) => state.activeCall);
  const startCall = useCallStore((state) => state.startCall);
  const setPeer = useCallStore((state) => state.setPeer);
  const endCall = useCallStore((state) => state.endCall);

  useEffect(() => {
    const manager = getCallManager();
    manager.init();

    const handleIncoming = async (data: IncomingCall) => {
      startCall({
        otherUser: { _id: data.from, username: 'Pulse user' },
        callType: data.callType,
        incoming: data,
      });

      // Fill in the caller's name and picture once the call sheet is up.
      try {
        const response = await fetch(`/api/users/${data.from}`);
        if (response.ok) {
          const payload = await response.json();
          const user = payload.user;
          if (user?.username) {
            setPeer({
              _id: String(user._id),
              username: user.username,
              profilePicture: user.profilePicture,
            });
          }
        }
      } catch (error) {
        console.error('Could not load caller profile:', error);
      }
    };

    const handleEnded = () => endCall();

    manager.on('incoming', handleIncoming);
    manager.on('ended', handleEnded);

    return () => {
      manager.off('incoming', handleIncoming);
      manager.off('ended', handleEnded);
    };
  }, [startCall, setPeer, endCall]);

  if (!activeCall) return null;

  return (
    <CallModal
      callType={activeCall.callType}
      otherUser={activeCall.otherUser}
      incoming={activeCall.incoming}
      onClose={endCall}
    />
  );
}
