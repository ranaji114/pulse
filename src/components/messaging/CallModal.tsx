'use client';

import { useEffect, useRef, useState } from 'react';
import {
  PhoneIcon,
  PhoneXMarkIcon,
  MicrophoneIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { getCallManager, IncomingCall } from '@/lib/webrtc';
import { ParticipantUser } from '@/models/Message';

interface CallModalProps {
  callType: 'voice' | 'video';
  otherUser: ParticipantUser | null;
  incoming?: IncomingCall;
  onClose: () => void;
}

type UiStatus = 'ringing' | 'connecting' | 'active' | 'reconnecting';

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [minutes, seconds].map((value) => value.toString().padStart(2, '0'));
  if (hours > 0) parts.unshift(hours.toString().padStart(2, '0'));
  return parts.join(':');
}

export default function CallModal({ callType, otherUser, incoming, onClose }: CallModalProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const startedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<UiStatus>(incoming ? 'ringing' : 'connecting');
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [endReason, setEndReason] = useState('');
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    const manager = getCallManager();
    manager.init();
    manager.attachAudioElement(remoteAudioRef.current);

    const handleLocal = (stream: MediaStream) => setLocalStream(stream);
    const handleRemote = (stream: MediaStream) => setRemoteStream(stream);
    const handleState = (state: string) => {
      if (state === 'active') setStatus('active');
      else if (state === 'reconnecting') setStatus('reconnecting');
      else if (state === 'connecting') {
        setStatus((previous) => (previous === 'active' ? previous : 'connecting'));
      }
    };
    const handleEnded = (reason: string) => {
      setEndReason(reason);
      window.setTimeout(() => onCloseRef.current(), 900);
    };
    const handleError = (message: string) => setError(message);

    manager.on('localStream', handleLocal);
    manager.on('remoteStream', handleRemote);
    manager.on('state', handleState);
    manager.on('ended', handleEnded);
    manager.on('error', handleError);

    if (!startedRef.current) {
      startedRef.current = true;
      if (incoming) {
        setStatus('ringing');
      } else if (otherUser?._id) {
        manager.initializeCall(otherUser._id.toString(), { video: callType === 'video' });
      }
    }

    return () => {
      manager.off('localStream', handleLocal);
      manager.off('remoteStream', handleRemote);
      manager.off('state', handleState);
      manager.off('ended', handleEnded);
      manager.off('error', handleError);
      manager.attachAudioElement(null);
    };
  }, [incoming, otherUser?._id, callType]);

  // Call timer runs only while media is connected. Reconnecting keeps the value.
  useEffect(() => {
    if (status !== 'active') return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    const element = localVideoRef.current;
    if (element && localStream) {
      element.srcObject = localStream;
      element.play().catch(() => undefined);
    }
  }, [localStream, videoOff]);

  useEffect(() => {
    if (!remoteStream) return;

    if (callType === 'video' && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
      remoteVideoRef.current.play().catch(() => undefined);
    } else if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
      remoteAudioRef.current.play().catch(() => undefined);
    }
  }, [remoteStream, callType]);

  const acceptCall = async () => {
    if (!incoming) return;
    setStatus('connecting');
    await getCallManager().answerCall(incoming.offer, incoming.from, incoming.callType, !videoOff);
  };

  const declineCall = () => {
    getCallManager().rejectCall();
  };

  const endCall = () => {
    getCallManager().endCall();
  };

  const toggleMute = () => {
    const enabled = getCallManager().toggleAudio();
    setMuted(!enabled);
  };

  const toggleVideo = () => {
    const enabled = getCallManager().toggleVideo();
    setVideoOff(!enabled);
  };

  const switchCamera = async () => {
    setSwitching(true);
    try {
      await getCallManager().switchCamera();
    } finally {
      setSwitching(false);
    }
  };

  const toggleSpeaker = async () => {
    const next = !speaker;
    setSpeaker(next);
    await getCallManager().setSpeaker(next);
  };

  const isIncoming = Boolean(incoming) && status === 'ringing' && !endReason;
  const displayName = otherUser?.username || 'Pulse user';
  const initial = displayName.charAt(0).toUpperCase();

  const statusText = endReason
    ? endReason === 'declined'
      ? 'Call declined'
      : endReason === 'failed'
        ? 'Call failed'
        : 'Call ended'
    : error
      ? error
      : isIncoming
        ? `Incoming ${callType} call`
        : status === 'ringing'
          ? 'Ringing…'
          : status === 'connecting'
            ? 'Connecting…'
            : status === 'reconnecting'
              ? 'Reconnecting…'
              : formatDuration(seconds);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#0b0b0f] text-white">
      {/* Remote media */}
      {callType === 'video' ? (
        <>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
          {!remoteStream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#1c1c24] to-black">
              <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gray-700 text-4xl font-semibold">
                {initial}
              </div>
              <p className="mt-6 text-2xl font-semibold">{displayName}</p>
              <p className="mt-1 text-sm text-gray-300">{statusText}</p>
            </div>
          )}
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#1c1c24] to-black">
          <div className="relative mb-6 flex h-32 w-32 items-center justify-center">
            {status === 'ringing' || status === 'connecting' ? (
              <span className="absolute h-full w-full animate-ping rounded-full bg-white/10" />
            ) : null}
            <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-gray-700 text-4xl font-semibold">
              {otherUser?.profilePicture ? (
                <img
                  src={otherUser.profilePicture}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                initial
              )}
            </div>
          </div>
          <p className="text-2xl font-semibold">{displayName}</p>
          <p className="mt-1 text-sm text-gray-300">{statusText}</p>
        </div>
      )}

      {/* Local preview */}
      {callType === 'video' && !videoOff && (
        <div className="absolute right-3 top-3 h-40 w-28 overflow-hidden rounded-xl border border-white/30 bg-black shadow-lg">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      {/* Top status (video call) */}
      {callType === 'video' && remoteStream && (
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent p-4">
          <p className="text-lg font-semibold">{displayName}</p>
          <p className="text-xs text-gray-300">{statusText}</p>
        </div>
      )}

      {error && callType === 'video' && (
        <div className="absolute inset-x-4 top-20 rounded-lg bg-red-600/80 p-3 text-center text-sm">
          {error}
        </div>
      )}

      {/* Incoming call actions */}
      {isIncoming ? (
        <div className="relative mt-auto w-full px-6 pb-10">
          <p className="mb-8 text-center text-sm text-gray-300">
            {callType === 'video' ? 'Video call from ' : 'Voice call from '}
            <span className="font-semibold text-white">{displayName}</span>
          </p>

          <div className="flex items-center justify-center gap-16">
            <button
              onClick={declineCall}
              className="flex flex-col items-center gap-2"
              aria-label="Decline call"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600">
                <PhoneXMarkIcon className="h-7 w-7" />
              </span>
              <span className="text-xs text-gray-300">Decline</span>
            </button>

            <button
              onClick={acceptCall}
              className="flex flex-col items-center gap-2"
              aria-label="Accept call"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-600">
                <PhoneIcon className="h-7 w-7" />
              </span>
              <span className="text-xs text-gray-300">Accept</span>
            </button>
          </div>

          {callType === 'video' && (
            <button
              onClick={() => setVideoOff((value) => !value)}
              className={`mx-auto mt-8 block rounded-full px-4 py-2 text-xs ${
                videoOff ? 'bg-white text-black' : 'bg-white/10 text-white'
              }`}
            >
              {videoOff ? 'Joining with camera off' : 'Camera on'}
            </button>
          )}
        </div>
      ) : (
        /* In-call controls */
        <div className="relative mt-auto w-full px-5 pb-10">
          <div className="mx-auto grid max-w-md grid-cols-3 gap-5">
            <button onClick={toggleMute} className="flex flex-col items-center gap-2">
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full ${
                  muted ? 'bg-white text-black' : 'bg-white/15'
                }`}
              >
                <MicrophoneIcon className="h-6 w-6" />
              </span>
              <span className="text-[11px] text-gray-300">{muted ? 'Unmute' : 'Mute'}</span>
            </button>

            <button onClick={toggleSpeaker} className="flex flex-col items-center gap-2">
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-full ${
                  speaker ? 'bg-white text-black' : 'bg-white/15'
                }`}
              >
                {speaker ? (
                  <SpeakerWaveIcon className="h-6 w-6" />
                ) : (
                  <SpeakerXMarkIcon className="h-6 w-6" />
                )}
              </span>
              <span className="text-[11px] text-gray-300">Speaker</span>
            </button>

            {callType === 'video' ? (
              <button onClick={toggleVideo} className="flex flex-col items-center gap-2">
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-full ${
                    videoOff ? 'bg-white text-black' : 'bg-white/15'
                  }`}
                >
                  {videoOff ? (
                    <VideoCameraSlashIcon className="h-6 w-6" />
                  ) : (
                    <VideoCameraIcon className="h-6 w-6" />
                  )}
                </span>
                <span className="text-[11px] text-gray-300">Camera</span>
              </button>
            ) : (
              <button onClick={toggleMute} className="flex flex-col items-center gap-2 opacity-0">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                  <MicrophoneIcon className="h-6 w-6" />
                </span>
                <span className="text-[11px]">Mute</span>
              </button>
            )}

            {callType === 'video' ? (
              <button
                onClick={switchCamera}
                disabled={switching || videoOff}
                className="flex flex-col items-center gap-2 disabled:opacity-40"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                  <ArrowPathIcon className="h-6 w-6" />
                </span>
                <span className="text-[11px] text-gray-300">Flip</span>
              </button>
            ) : (
              <div />
            )}

            <button onClick={endCall} className="flex flex-col items-center gap-2">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600">
                <PhoneXMarkIcon className="h-6 w-6" />
              </span>
              <span className="text-[11px] text-gray-300">End</span>
            </button>

            <div />
          </div>

          {status === 'reconnecting' && (
            <p className="mt-5 text-center text-xs text-yellow-300">
              Connection dropped. Reconnecting…
            </p>
          )}
        </div>
      )}
    </div>
  );
}
