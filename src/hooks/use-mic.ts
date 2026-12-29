import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Capacitor, registerPlugin } from "@capacitor/core";

const NativeMicPermission = registerPlugin<{ requestPermission: () => Promise<{ granted: boolean }> }>("NativeMicrophonePermission");
const NativeAudio = registerPlugin<{ activateVoiceMode: () => Promise<{ active: boolean }>; deactivateVoiceMode: () => Promise<void> }>("NativeAudio");

type Signal = { from: string; to: string; kind: "offer" | "answer" | "candidate" | "request-offer"; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
const rtcConfig: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };

/** Browser WebRTC mesh audio over the app's existing Supabase Realtime channel. */
export function useMic(roomId: string, userId: string) {
  const [speaking, setSpeaking] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [remoteSpeaking, setRemoteSpeaking] = useState<Record<string, boolean>>({});
  const remoteAnalyzersRef = useRef(new Map<string, { context: AudioContext; frame: number }>());
  // Route remote voice through Web Audio so Android WebView does not depend
  // on background autoplay of hidden HTMLAudioElements.
  const remotePlaybackContextRef = useRef<AudioContext | null>(null);
  const remotePlaybackNodesRef = useRef(new Map<string, MediaStreamAudioSourceNode>());
  const remotePlaybackStreamsRef = useRef(new Map<string, MediaStream>());
  const remoteStreamsRef = useRef(new Map<string, MediaStream>());
  const connectRemotePlayback = useCallback((remoteId: string, stream: MediaStream) => {
    remoteStreamsRef.current.set(remoteId, stream);
    const context = remotePlaybackContextRef.current;
    if (!context) return;
    const previousStream = remotePlaybackStreamsRef.current.get(remoteId);
    if (previousStream === stream && remotePlaybackNodesRef.current.has(remoteId)) return;
    // A peer can reconnect with a new MediaStream under the same user ID.
    // Replace the old source instead of leaving playback attached to a dead stream.
    remotePlaybackNodesRef.current.get(remoteId)?.disconnect();
    remotePlaybackNodesRef.current.delete(remoteId);
    remotePlaybackStreamsRef.current.delete(remoteId);
    try {
      const source = context.createMediaStreamSource(stream);
      source.connect(context.destination);
      remotePlaybackNodesRef.current.set(remoteId, source);
      remotePlaybackStreamsRef.current.set(remoteId, stream);
      if (context.state === "suspended") void context.resume().catch((error) => console.warn("Remote voice audio context resume failed", error));
    } catch (error) {
      console.warn("Remote voice playback connection failed", { remoteId, error });
    }
  }, []);
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef(new Map<string, RTCIceCandidateInit[]>());
  // Prevent overlapping offers when presence and ICE recovery events race.
  const makingOfferRef = useRef(new Set<string>());

  // Android owns voice-call audio routing/focus for the lifetime of the room.
  // WebRTC media capture remains inside Android WebView and uses Android's native permission bridge.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let mounted = true;
    void NativeAudio.activateVoiceMode().catch((error) => {
      console.warn("Android voice audio mode could not be activated", error);
    });
    return () => {
      if (!mounted) return;
      mounted = false;
      void NativeAudio.deactivateVoiceMode().catch((error) => {
        console.warn("Android voice audio mode could not be restored", error);
      });
    };
  }, []);

  const send = useCallback((signal: Signal) => {
    void channelRef.current?.send({ type: "broadcast", event: "signal", payload: signal });
  }, []);

  const makeOffer = useCallback(async (remoteId: string) => {
    const pc = peersRef.current.get(remoteId);
    if (!pc || userId.localeCompare(remoteId) > 0 || makingOfferRef.current.has(remoteId)) return;
    if (pc.signalingState !== "stable") return;
    makingOfferRef.current.add(remoteId);
    try {
      const offer = await pc.createOffer({ iceRestart: pc.iceConnectionState === "failed" });
      await pc.setLocalDescription(offer);
      send({ from: userId, to: remoteId, kind: "offer", sdp: pc.localDescription ?? offer });
    } catch (error) { console.warn("Room voice offer failed", error); }
    finally { makingOfferRef.current.delete(remoteId); }
  }, [send, userId]);

  const ensurePeer = useCallback((remoteId: string) => {
    const existing = peersRef.current.get(remoteId);
    if (existing) return existing;
    const pc = new RTCPeerConnection(rtcConfig);
    const audioTransceiver = pc.addTransceiver("audio", { direction: streamRef.current ? "sendrecv" : "recvonly" });
    if (streamRef.current) {
      const track = streamRef.current.getAudioTracks()[0];
      if (track) void audioTransceiver.sender.replaceTrack(track);
    }
    pc.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      connectRemotePlayback(remoteId, stream);
      setRemoteStreams((current) => ({ ...current, [remoteId]: stream }));
      const previous = remoteAnalyzersRef.current.get(remoteId);
      if (previous) { cancelAnimationFrame(previous.frame); void previous.context.close(); }
      try {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        let lastLoud = 0;
        let active = false;
        const detect = (now: number) => {
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const value of samples) { const delta = (value - 128) / 128; sum += delta * delta; }
          if (Math.sqrt(sum / samples.length) > 0.035) lastLoud = now;
          const next = lastLoud > 0 && now - lastLoud < 350;
          if (next !== active) { active = next; setRemoteSpeaking(current => ({ ...current, [remoteId]: next })); }
          const entry = remoteAnalyzersRef.current.get(remoteId);
          if (entry?.context === context) entry.frame = requestAnimationFrame(detect);
        };
        const frame = requestAnimationFrame(detect);
        remoteAnalyzersRef.current.set(remoteId, { context, frame });
      } catch (error) { console.warn("Remote voice activity detection unavailable", error); }
    };
    // If the mic is enabled while an earlier recv-only offer is still being
    // answered, negotiationneeded can fire while signaling is unstable. Retry
    // when the answer returns the peer to stable, but only if sendrecv was not
    // actually negotiated yet.
    const renegotiateForLocalMic = () => {
      if (!streamRef.current || pc.signalingState !== "stable") return;
      const audio = pc.getTransceivers().find((item) => item.receiver.track.kind === "audio");
      if (!audio || audio.direction !== "sendrecv" || audio.currentDirection === "sendrecv") return;
      if (userId.localeCompare(remoteId) < 0) void makeOffer(remoteId);
      else send({ from: userId, to: remoteId, kind: "request-offer" });
    };
    pc.onnegotiationneeded = renegotiateForLocalMic;
    pc.onsignalingstatechange = renegotiateForLocalMic;
    pc.onicecandidate = (event) => {
      if (event.candidate) send({ from: userId, to: remoteId, kind: "candidate", candidate: event.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        remotePlaybackNodesRef.current.get(remoteId)?.disconnect();
        remotePlaybackNodesRef.current.delete(remoteId);
        remotePlaybackStreamsRef.current.delete(remoteId);
        remoteStreamsRef.current.delete(remoteId);
        setRemoteStreams((current) => { const next = { ...current }; delete next[remoteId]; return next; });
        setRemoteSpeaking((current) => { const next = { ...current }; delete next[remoteId]; return next; });
        const analyzer = remoteAnalyzersRef.current.get(remoteId);
        if (analyzer) { cancelAnimationFrame(analyzer.frame); void analyzer.context.close(); remoteAnalyzersRef.current.delete(remoteId); }
        if (pc.connectionState === "failed") {
          // Recover the mesh link after NAT/network changes. The lower user ID
          // remains the deterministic offerer, preventing offer glare.
          if (userId.localeCompare(remoteId) < 0) void makeOffer(remoteId);
          else send({ from: userId, to: remoteId, kind: "request-offer" });
        }
      }
    };
    peersRef.current.set(remoteId, pc);
    return pc;
  }, [send, userId, makeOffer, connectRemotePlayback]);

  useEffect(() => {
    if (!roomId || !userId) return;
    const channel = supabase.channel(`voice-room:${roomId}`, { config: { presence: { key: userId }, broadcast: { ack: true } } });
    channelRef.current = channel;
    // Reconcile the full presence snapshot on every sync and after our own
    // subscription is tracked, closing the initial-subscription race.
    const syncPresentPeers = () => {
      const members = channel.presenceState();
      for (const remoteId of Object.keys(members)) {
        if (remoteId === userId) continue;
        ensurePeer(remoteId);
        if (streamRef.current) {
          if (userId.localeCompare(remoteId) < 0) void makeOffer(remoteId);
          else send({ from: userId, to: remoteId, kind: "request-offer" });
        }
      }
    };
    channel.on("broadcast", { event: "signal" }, async ({ payload }) => {
      const signal = payload as Signal;
      if (!signal || signal.to !== userId || signal.from === userId) return;
      const pc = ensurePeer(signal.from);
      try {
        if (signal.kind === "request-offer") {
          if (userId.localeCompare(signal.from) < 0) await makeOffer(signal.from);
        } else if (signal.kind === "offer" && signal.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
          for (const candidate of pendingRef.current.get(signal.from) ?? []) await pc.addIceCandidate(candidate);
          pendingRef.current.delete(signal.from);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send({ from: userId, to: signal.from, kind: "answer", sdp: pc.localDescription ?? answer });
        } else if (signal.kind === "answer" && signal.sdp) {
          if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            // ICE candidates may arrive before the answer over Realtime; apply them once SDP is ready.
            for (const candidate of pendingRef.current.get(signal.from) ?? []) await pc.addIceCandidate(candidate);
            pendingRef.current.delete(signal.from);
          }
        } else if (signal.kind === "candidate" && signal.candidate) {
          if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
          else pendingRef.current.set(signal.from, [...(pendingRef.current.get(signal.from) ?? []), signal.candidate]);
        }
      } catch (error) { console.warn("Room voice signaling failed", error); }
    });
    channel.on("presence", { event: "sync" }, syncPresentPeers);
    void channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ user_id: userId, joined_at: new Date().toISOString() });
        syncPresentPeers();
      }
    });
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      audioRef.current?.close();
      audioRef.current = null;
      for (const pc of peersRef.current.values()) {
        for (const sender of pc.getSenders()) if (sender.track?.kind === "audio") void sender.replaceTrack(null);
        pc.close();
      }
      peersRef.current.clear();
      makingOfferRef.current.clear();
      for (const source of remotePlaybackNodesRef.current.values()) source.disconnect();
      remotePlaybackNodesRef.current.clear();
      remotePlaybackStreamsRef.current.clear();
      remoteStreamsRef.current.clear();
      void remotePlaybackContextRef.current?.close();
      remotePlaybackContextRef.current = null;
      pendingRef.current.clear();
      setRemoteStreams({});
      setRemoteSpeaking({});
      for (const analyzer of remoteAnalyzersRef.current.values()) { cancelAnimationFrame(analyzer.frame); void analyzer.context.close(); }
      remoteAnalyzersRef.current.clear();
      void channel.untrack();
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomId, userId, ensurePeer, makeOffer, send]);

  const stop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void audioRef.current?.close();
    audioRef.current = null;
    setSpeaking(false);
    for (const [remoteId, pc] of peersRef.current) {
      for (const sender of pc.getSenders()) if (sender.track?.kind === "audio") void sender.replaceTrack(null);
      const transceiver = pc.getTransceivers().find((item) => item.receiver.track.kind === "audio");
      if (transceiver) transceiver.direction = "recvonly";
      if (userId.localeCompare(remoteId) < 0) void makeOffer(remoteId);
      else send({ from: userId, to: remoteId, kind: "request-offer" });
    }
  }, [makeOffer, send, userId]);

  const activateRemotePlayback = useCallback(() => {
    const context = remotePlaybackContextRef.current ?? new AudioContext();
    remotePlaybackContextRef.current = context;
    void context.resume().catch((error) => console.warn("Could not activate room speaker audio", error));
    for (const [remoteId, stream] of remoteStreamsRef.current) connectRemotePlayback(remoteId, stream);
  }, [connectRemotePlayback]);

  useEffect(() => {
    // Any in-room touch/click is a user gesture that can unlock Android WebView audio.
    document.addEventListener("pointerdown", activateRemotePlayback, { passive: true });
    return () => document.removeEventListener("pointerdown", activateRemotePlayback);
  }, [activateRemotePlayback]);

  const start = useCallback(async () => {
    if (streamRef.current) return;
    // Resume output synchronously from the microphone button gesture before
    // awaiting Android permission/media capture, then attach all active peers.
    activateRemotePlayback();
    if (Capacitor.isNativePlatform()) {
      const permission = await NativeMicPermission.requestPermission();
      if (!permission?.granted) {
        throw new Error("تم رفض إذن استخدام الميكروفون. يمكنك السماح به من إعدادات التطبيق.");
      }
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("خدمة الميكروفون غير متاحة في WebView الخاص بأندرويد. حدّث Android System WebView ثم أعد فتح التطبيق.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    stream.getAudioTracks().forEach((track) => { track.enabled = true; });
    streamRef.current = stream;
    const ctx = new AudioContext();
    audioRef.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const buffer = new Uint8Array(analyser.fftSize);
    let lastLoud = 0;
    let current = false;
    const loop = (now: number) => {
      analyser.getByteTimeDomainData(buffer);
      let sum = 0;
      for (const value of buffer) { const delta = (value - 128) / 128; sum += delta * delta; }
      if (Math.sqrt(sum / buffer.length) > 0.035) lastLoud = now;
      const next = now - lastLoud < 350 && lastLoud > 0;
      if (next !== current) { current = next; setSpeaking(next); }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    for (const remoteId of Object.keys(channelRef.current?.presenceState() ?? {})) {
      if (remoteId === userId) continue;
      const pc = ensurePeer(remoteId);
      const transceiver = pc.getTransceivers().find((item) => item.receiver.track.kind === "audio");
      if (transceiver) {
        transceiver.direction = "sendrecv";
        const sender = transceiver.sender;
        const track = stream.getAudioTracks()[0];
        if (track) await sender.replaceTrack(track);
      } else {
        for (const track of stream.getAudioTracks()) pc.addTrack(track, stream);
      }
      if (userId.localeCompare(remoteId) < 0) await makeOffer(remoteId);
      else send({ from: userId, to: remoteId, kind: "request-offer" });
    }
  }, [ensurePeer, makeOffer, send, userId, connectRemotePlayback, activateRemotePlayback]);

  useEffect(() => stop, [stop]);
  return { start, stop, speaking, remoteStreams, remoteSpeaking };
}
