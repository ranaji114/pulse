import SocketManager from './socket';

export type CallState = 'idle' | 'ringing' | 'connecting' | 'active' | 'reconnecting' | 'ended';
export type CallType = 'voice' | 'video';

export interface CallOptions {
  video: boolean;
}

export interface IncomingCall {
  from: string;
  callType: CallType;
  offer: RTCSessionDescriptionInit;
}

interface EventMap {
  incoming: (data: IncomingCall) => void;
  localStream: (stream: MediaStream) => void;
  remoteStream: (stream: MediaStream) => void;
  state: (state: CallState) => void;
  ended: (reason: string) => void;
  error: (message: string) => void;
}

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [];

  const stunUrls = (
    process.env.NEXT_PUBLIC_STUN_URLS ||
    'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302,stun:stun.cloudflare.com:3478'
  )
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);

  servers.push({ urls: stunUrls });

  // TURN is required when both peers sit behind strict NATs or mobile carriers.
  // Set these three variables to a TURN provider for reliable calls.
  const turnUrls = (process.env.NEXT_PUBLIC_TURN_URLS || '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean);

  if (turnUrls.length > 0) {
    servers.push({
      urls: turnUrls,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME || '',
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || '',
    });
  }

  return servers;
}

export class WebRTCManager {
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private socketManager = SocketManager.getInstance();
  private boundSocket: ReturnType<SocketManager['getSocket']> = null;
  private bindTimer: number | null = null;
  private remoteUserId: string | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private listeners = new Map<keyof EventMap, Set<(payload: never) => void>>();
  private callType: CallType = 'voice';
  private state: CallState = 'idle';
  private facingMode: 'user' | 'environment' = 'user';
  private disconnectProbe: number | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private speakerOn = false;

  // ---- events ---------------------------------------------------------

  on<K extends keyof EventMap>(event: K, listener: EventMap[K]): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener as (payload: never) => void);
  }

  off<K extends keyof EventMap>(event: K, listener: EventMap[K]): void {
    this.listeners.get(event)?.delete(listener as (payload: never) => void);
  }

  private emit<K extends keyof EventMap>(event: K, ...args: Parameters<EventMap[K]>): void {
    this.listeners.get(event)?.forEach((listener) => {
      (listener as unknown as (...params: Parameters<EventMap[K]>) => void)(...args);
    });
  }

  private setState(next: CallState): void {
    if (this.state === next) return;
    this.state = next;
    this.emit('state', next);
  }

  getState(): CallState {
    return this.state;
  }

  // ---- socket wiring --------------------------------------------------

  init(): void {
    this.bindSocket();
  }

  private bindSocket(): void {
    const socket = this.socketManager.getSocket();

    if (!socket) {
      if (this.bindTimer === null) {
        this.bindTimer = window.setInterval(() => {
          if (this.socketManager.getSocket()) {
            if (this.bindTimer) window.clearInterval(this.bindTimer);
            this.bindTimer = null;
            this.bindSocket();
          }
        }, 500);
      }
      return;
    }

    if (this.boundSocket === socket) return;
    this.boundSocket = socket;

    socket.on('incoming_call', (data: IncomingCall) => this.handleIncomingCall(data));
    socket.on('call_answered', (data: { answer: RTCSessionDescriptionInit }) =>
      this.handleCallAnswered(data)
    );
    socket.on('call_rejected', () => this.handleRemoteEnd('declined'));
    socket.on('call_ended', () => this.handleRemoteEnd('ended'));
    socket.on('ice_candidate', (data: { candidate: RTCIceCandidateInit }) =>
      this.handleIceCandidate(data)
    );
    socket.on('renegotiate_offer', (data: { offer: RTCSessionDescriptionInit }) =>
      this.handleRenegotiateOffer(data)
    );
    socket.on('renegotiate_answer', (data: { answer: RTCSessionDescriptionInit }) =>
      this.handleRenegotiateAnswer(data)
    );
  }

  private emitSocket(event: string, payload: Record<string, unknown>): void {
    const socket = this.socketManager.getSocket();
    if (socket) socket.emit(event, payload);
  }

  // ---- call setup -----------------------------------------------------

  async initializeCall(targetUserId: string, options: CallOptions): Promise<void> {
    try {
      this.reset();
      this.remoteUserId = targetUserId;
      this.callType = options.video ? 'video' : 'voice';
      this.setState('ringing');

      await this.openLocalMedia(options.video);
      this.createPeerConnection();
      this.addLocalTracks();

      const offer = await this.peerConnection!.createOffer();
      await this.peerConnection!.setLocalDescription(offer);

      this.emitSocket('call_user', {
        to: targetUserId,
        callType: this.callType,
        offer,
      });
    } catch (error) {
      console.error('Error starting call:', error);
      this.fail('Cannot access camera or microphone');
    }
  }

  async answerCall(
    offer: RTCSessionDescriptionInit,
    callerId: string,
    callType: CallType,
    withVideo = true
  ): Promise<void> {
    try {
      this.reset();
      this.remoteUserId = callerId;
      this.callType = callType;
      this.setState('connecting');

      await this.openLocalMedia(callType === 'video' && withVideo);
      this.createPeerConnection();
      this.addLocalTracks();

      await this.peerConnection!.setRemoteDescription(offer);
      await this.flushPendingCandidates();

      const answer = await this.peerConnection!.createAnswer();
      await this.peerConnection!.setLocalDescription(answer);

      this.emitSocket('answer_call', { to: callerId, answer });
    } catch (error) {
      console.error('Error answering call:', error);
      this.fail('Cannot access camera or microphone');
    }
  }

  private async openLocalMedia(video: boolean): Promise<void> {
    this.localStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: video
        ? {
            facingMode: this.facingMode,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }
        : false,
    });

    this.emit('localStream', this.localStream);
  }

  private createPeerConnection(): void {
    this.peerConnection = new RTCPeerConnection({
      iceServers: buildIceServers(),
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });

    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate && this.remoteUserId) {
        this.emitSocket('ice_candidate', {
          to: this.remoteUserId,
          candidate: event.candidate,
        });
      }
    };

    this.peerConnection.ontrack = (event) => {
      if (!this.remoteStream) this.remoteStream = new MediaStream();
      if (!this.remoteStream.getTracks().some((track) => track.id === event.track.id)) {
        this.remoteStream.addTrack(event.track);
      }
      this.emit('remoteStream', this.remoteStream);
    };

    this.peerConnection.onconnectionstatechange = () => {
      const connectionState = this.peerConnection?.connectionState;

      if (connectionState === 'connected') {
        this.clearDisconnectProbe();
        this.setState('active');
      } else if (connectionState === 'disconnected') {
        this.setState('reconnecting');
        this.scheduleDisconnectProbe();
      } else if (connectionState === 'failed') {
        this.restartIce();
      }
    };

    this.peerConnection.oniceconnectionstatechange = () => {
      const iceState = this.peerConnection?.iceConnectionState;
      if (iceState === 'connected' || iceState === 'completed') {
        this.clearDisconnectProbe();
        this.setState('active');
      } else if (iceState === 'failed') {
        this.restartIce();
      }
    };
  }

  private addLocalTracks(): void {
    if (!this.peerConnection || !this.localStream) return;
    this.localStream.getTracks().forEach((track) => {
      this.peerConnection!.addTrack(track, this.localStream!);
    });
  }

  private scheduleDisconnectProbe(): void {
    this.clearDisconnectProbe();
    this.disconnectProbe = window.setTimeout(() => {
      if (
        this.peerConnection?.connectionState === 'disconnected' ||
        this.peerConnection?.iceConnectionState === 'disconnected'
      ) {
        this.restartIce();
      }
    }, 4000);
  }

  private clearDisconnectProbe(): void {
    if (this.disconnectProbe !== null) {
      window.clearTimeout(this.disconnectProbe);
      this.disconnectProbe = null;
    }
  }

  // ICE restart keeps a long call alive when the network path changes.
  private async restartIce(): Promise<void> {
    if (!this.peerConnection || !this.remoteUserId) return;

    this.setState('reconnecting');

    try {
      this.peerConnection.restartIce();
      const offer = await this.peerConnection.createOffer({ iceRestart: true });
      await this.peerConnection.setLocalDescription(offer);
      this.emitSocket('renegotiate_offer', { to: this.remoteUserId, offer });
    } catch (error) {
      console.error('ICE restart failed:', error);
      this.fail('Connection lost');
    }
  }

  private async handleRenegotiateOffer(data: { offer: RTCSessionDescriptionInit }): Promise<void> {
    if (!this.peerConnection || !this.remoteUserId) return;

    try {
      await this.peerConnection.setRemoteDescription(data.offer);
      await this.flushPendingCandidates();
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      this.emitSocket('renegotiate_answer', { to: this.remoteUserId, answer });
      this.setState('connecting');
    } catch (error) {
      console.error('Renegotiation failed:', error);
    }
  }

  private async handleRenegotiateAnswer(data: { answer: RTCSessionDescriptionInit }): Promise<void> {
    if (!this.peerConnection || this.peerConnection.signalingState !== 'have-local-offer') return;

    try {
      await this.peerConnection.setRemoteDescription(data.answer);
      await this.flushPendingCandidates();
    } catch (error) {
      console.error('Could not apply renegotiation answer:', error);
    }
  }

  // ---- incoming / answered -------------------------------------------

  private handleIncomingCall(data: IncomingCall): void {
    if (this.state !== 'idle' && this.state !== 'ended') return;
    this.remoteUserId = data.from;
    this.callType = data.callType;
    this.setState('ringing');
    this.emit('incoming', data);
  }

  private async handleCallAnswered(data: { answer: RTCSessionDescriptionInit }): Promise<void> {
    if (!this.peerConnection) return;
    if (this.peerConnection.signalingState !== 'have-local-offer') return;

    try {
      await this.peerConnection.setRemoteDescription(data.answer);
      await this.flushPendingCandidates();
      this.setState('connecting');
    } catch (error) {
      console.error('Could not apply call answer:', error);
    }
  }

  private async handleIceCandidate(data: { candidate: RTCIceCandidateInit }): Promise<void> {
    if (!this.peerConnection || !this.peerConnection.remoteDescription) {
      this.pendingCandidates.push(data.candidate);
      return;
    }

    try {
      await this.peerConnection.addIceCandidate(data.candidate);
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }

  private async flushPendingCandidates(): Promise<void> {
    if (!this.peerConnection) return;
    const queued = [...this.pendingCandidates];
    this.pendingCandidates = [];

    for (const candidate of queued) {
      try {
        await this.peerConnection.addIceCandidate(candidate);
      } catch (error) {
        console.error('Error adding queued ICE candidate:', error);
      }
    }
  }

  private handleRemoteEnd(reason: string): void {
    this.reset();
    this.setState('ended');
    this.emit('ended', reason);
  }

  private fail(message: string): void {
    this.emit('error', message);
    this.reset();
    this.setState('ended');
    this.emit('ended', 'failed');
  }

  // ---- controls -------------------------------------------------------

  toggleAudio(): boolean {
    const track = this.localStream?.getAudioTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return track.enabled;
  }

  setMuted(muted: boolean): void {
    const track = this.localStream?.getAudioTracks()[0];
    if (track) track.enabled = !muted;
  }

  toggleVideo(): boolean {
    const track = this.localStream?.getVideoTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return track.enabled;
  }

  async switchCamera(): Promise<void> {
    if (!this.localStream || this.callType !== 'video') return;

    const nextFacing = this.facingMode === 'user' ? 'environment' : 'user';

    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
        audio: false,
      });
      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) return;

      const sender = this.peerConnection
        ?.getSenders()
        .find((item) => item.track?.kind === 'video');

      if (sender) await sender.replaceTrack(newTrack);

      this.localStream.getVideoTracks().forEach((track) => {
        track.stop();
        this.localStream?.removeTrack(track);
      });
      this.localStream.addTrack(newTrack);
      this.facingMode = nextFacing;
      this.emit('localStream', this.localStream);
    } catch (error) {
      console.error('Could not switch camera:', error);
    }
  }

  attachAudioElement(element: HTMLAudioElement | null): void {
    this.audioElement = element;
  }

  async setSpeaker(on: boolean): Promise<void> {
    this.speakerOn = on;

    // Android WebView: the native bridge changes the audio route.
    const native = (window as unknown as { PulseAudio?: { setSpeaker?: (value: boolean) => void } })
      .PulseAudio;
    if (native?.setSpeaker) {
      native.setSpeaker(on);
      return;
    }

    // Chrome fallback (desktop). Not reliable inside an Android WebView.
    const element = this.audioElement as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (element?.setSinkId) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const speaker = devices.find(
          (device) => device.kind === 'audiooutput' && device.deviceId === 'communications'
        );
        await element.setSinkId(on ? speaker?.deviceId || 'default' : '');
      } catch {
        // Ignore: device may not expose output selection.
      }
    }
  }

  isSpeakerOn(): boolean {
    return this.speakerOn;
  }

  endCall(): void {
    if (this.remoteUserId) {
      this.emitSocket('end_call', { to: this.remoteUserId });
    }
    this.reset();
    this.setState('ended');
    this.emit('ended', 'ended');
  }

  rejectCall(): void {
    if (this.remoteUserId) {
      this.emitSocket('reject_call', { to: this.remoteUserId });
    }
    this.reset();
    this.setState('ended');
    this.emit('ended', 'declined');
  }

  reset(): void {
    this.clearDisconnectProbe();

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    if (this.peerConnection) {
      this.peerConnection.onicecandidate = null;
      this.peerConnection.ontrack = null;
      this.peerConnection.onconnectionstatechange = null;
      this.peerConnection.oniceconnectionstatechange = null;
      this.peerConnection.close();
      this.peerConnection = null;
    }

    // Reset the Android audio route after the call.
    const native = (window as unknown as { PulseAudio?: { resetAudio?: () => void } }).PulseAudio;
    if (native?.resetAudio) native.resetAudio();

    this.remoteStream = null;
    this.remoteUserId = null;
    this.pendingCandidates = [];
    this.callType = 'voice';
    this.facingMode = 'user';
    this.speakerOn = false;
  }
}

let callManager: WebRTCManager | null = null;

export function getCallManager(): WebRTCManager {
  if (!callManager) {
    callManager = new WebRTCManager();
  }
  return callManager;
}
