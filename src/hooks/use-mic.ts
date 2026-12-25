import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Signal = { from: string; to: string; kind: "offer" | "answer" | "candidate" | "request-offer"; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
const rtcConfig: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };

/** Browser WebRTC mesh audio over the app's existing Supabase Realtime channel. */
export function useMic(roomId: string, userId: string, enabled = true) {
  const [speaking, setSpeaking] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef(new Map<string, RTCIceCandidateInit[]>());

  const send = useCallback((signal: Signal) => {
    void channelRef.current?.send({ type: "broadcast", event: "signal", payload: signal });
  }, []);

  const makeOffer = useCallback(async (remoteId: string) => {
    const pc = peersRef.current.get(remoteId);
    if (!pc || userId.localeCompare(remoteId) > 0) return;
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ from: userId, to: remoteId, kind: "offer", sdp: pc.localDescription ?? offer });
    } catch (error) { console.warn("Room voice offer failed", error); }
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
      setRemoteStreams((current) => ({ ...current, [remoteId]: stream }));
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) send({ from: userId, to: remoteId, kind: "candidate", candidate: event.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        setRemoteStreams((current) => { const next = { ...current }; delete next[remoteId]; return next; });
      }
    };
    peersRef.current.set(remoteId, pc);
    return pc;
  }, [send, userId]);

  useEffect(() => {
    if (!enabled || !roomId || !userId) return;
    const channel = supabase.channel(`voice-room:${roomId}`, { config: { presence: { key: userId }, broadcast: { ack: true } } });
    channelRef.current = channel;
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
          if (pc.signalingState === "have-local-offer") await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        } else if (signal.kind === "candidate" && signal.candidate) {
          if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
          else pendingRef.current.set(signal.from, [...(pendingRef.current.get(signal.from) ?? []), signal.candidate]);
        }
      } catch (error) { console.warn("Room voice signaling failed", error); }
    });
    channel.on("presence", { event: "sync" }, () => {
      const members = channel.presenceState();
      for (const remoteId of Object.keys(members)) {
        if (remoteId === userId) continue;
        ensurePeer(remoteId);
        if (streamRef.current && userId.localeCompare(remoteId) < 0) void makeOffer(remoteId);
      }
    });
    void channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") await channel.track({ user_id: userId, joined_at: new Date().toISOString() });
    });
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      audioRef.current?.close();
      audioRef.current = null;
      for (const pc of peersRef.current.values()) pc.close();
      peersRef.current.clear();
      setRemoteStreams({});
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomId, userId, enabled, ensurePeer, makeOffer, send]);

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

  const start = useCallback(async () => {
    if (!enabled) throw new Error("لا يمكن تشغيل الميك قبل دخول الغرفة");
    if (streamRef.current) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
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
  }, [enabled, ensurePeer, makeOffer, send, userId]);

  useEffect(() => stop, [stop]);
  return { start, stop, speaking, remoteStreams };
}
