import { create } from 'zustand';
import { IncomingCall, CallType } from '@/lib/webrtc';
import { ParticipantUser } from '@/models/Message';

export interface ActiveCall {
  otherUser: ParticipantUser | null;
  callType: CallType;
  incoming?: IncomingCall;
}

interface CallStore {
  activeCall: ActiveCall | null;
  startCall: (call: ActiveCall) => void;
  setPeer: (peer: ParticipantUser) => void;
  endCall: () => void;
}

export const useCallStore = create<CallStore>((set) => ({
  activeCall: null,
  startCall: (call) => set({ activeCall: call }),
  setPeer: (peer) =>
    set((state) => (state.activeCall ? { activeCall: { ...state.activeCall, otherUser: peer } } : state)),
  endCall: () => set({ activeCall: null }),
}));
