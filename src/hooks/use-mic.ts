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
  // Use a dedicated autoplay audio output for each remote participant.
  // Android WebView's MediaStreamAudioSourceNode output was unreliable on some
  // devices; HTMLMediaElement gives WebView's native media pipeline ownership
  // of decoding, routing, and playback.
  const remoteAudioElementsRef = useRef(new Map<string, HTMLAudioElement>());
  const remotePlaybackStreamsRef = useRef(new Map<string, MediaStream>());
  const remoteStreamsRef = useRef(new Map<string, MediaStream>());
  const playRemoteAudio = useCallback((remoteId: string) => {
    const audio = remoteAudioElementsRef.current.get(remoteId);
    if (!audio) return;
    audio.muted = false;
    audio.volume = 1;
    const playback = audio.play();
    if (playback && typeof playback.catch === "function") {
      void playback.catch((error) => console.warn("[voice-diag] audio.play rejected", { remoteId, name: error?.name, message: error?.message }));
    }
  }, []);
  const connectRemotePlayback = useCallback((remoteId: string, stream: MediaStream) => {
    remoteStreamsRef.current.set(remoteId, stream);
    const previousStream = remotePlaybackStreamsRef.current.get(remoteId);
    let audio = remoteAudioElementsRef.current.get(remoteId);
    if (!audio) {
      audio = document.createElement("audio");
      audio.autoplay = true;
      audio.muted = false;
      audio.volume = 1;
      audio.playsInline = true;
      audio.setAttribute("playsinline", "true");
      audio.setAttribute("webkit-playsinline", "true");
      audio.setAttribute("aria-hidden", "true");
      audio.tabIndex = -1;
      Object.assign(audio.style, {
        position: "fixed", width: "1px", height: "1px", opacity: "0",
        pointerEvents: "none", left: "-10px", bottom: "0",
      });
      audio.onplaying = () => console.info("[voice-diag] remote audio element playing", { remoteId, paused: audio?.paused, muted: audio?.muted, volume: audio?.volume, readyState: audio?.readyState });
      audio.onstalled = () => console.warn("Remote participant audio playback stalled", remoteId);
      document.body.appendChild(audio);
      remoteAudioElementsRef.current.set(remoteId, audio);
    }
    if (previousStream !== stream) {
      audio.srcObject = stream;
      remotePlaybackStreamsRef.current.set(remoteId, stream);
    }
    playRemoteAudio(remoteId);
  }, [playRemoteAudio]);
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const channelReadyRef = useRef(false);
  const queuedSignalsRef = useRef<Signal[]>([]);
  const audioRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef(new Map<string, RTCIceCandidateInit[]>());
  // Prevent overlapping offers when presence and ICE recovery events race.
  const makingOfferRef = useRef(new Set<string>());
  const pendingOfferRef = useRef(new Set<string>());
  const peerStatsTimersRef = useRef(new Map<string, ReturnType<typeof setInterval>>());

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
    const channel = channelRef.current;
    if (!channel || !channelReadyRef.current) {
      queuedSignalsRef.current.push(signal);
      return;
    }
    void channel.send({ type: "broadcast", event: "signal", payload: signal }).then((status) => {
      if (status !== "ok") {
        console.warn("[voice-diag] signaling broadcast not acknowledged", { kind: signal.kind, to: signal.to, status });
        queuedSignalsRef.current.push(signal);
      }
    }).catch((error) => {
      console.warn("[voice-diag] signaling broadcast failed", { kind: signal.kind, to: signal.to, error });
      queuedSignalsRef.current.push(signal);
    });
  }, []);

  const makeOffer = useCallback(async (remoteId: string) => {
    const pc = peersRef.current.get(remoteId);
    if (!pc || userId.localeCompare(remoteId) > 0 || makingOfferRef.current.has(remoteId)) return;
    if (pc.signalingState !== "stable") { pendingOfferRef.current.add(remoteId); return; }
    pendingOfferRef.current.delete(remoteId);
    makingOfferRef.current.add(remoteId);
    try {
      // Recompute the local audio direction immediately before every offer.
      // This prevents a stale recvonly transceiver from producing a one-way SDP
      // after a participant enables their microphone.
      const audioTransceiver = pc.getTransceivers().find((item) => item.receiver.track.kind === "audio");
      if (audioTransceiver) {
        const localTrack = streamRef.current?.getAudioTracks()[0] ?? null;
        audioTransceiver.direction = localTrack ? "sendrecv" : "recvonly";
        if (audioTransceiver.sender.track !== localTrack) await audioTransceiver.sender.replaceTrack(localTrack);
      }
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
      console.info("[voice-diag] remote track", { remoteId, kind: event.track.kind, readyState: event.track.readyState, muted: event.track.muted, streams: event.streams.length });
      event.track.onmute = () => console.warn("[voice-diag] remote track muted", { remoteId, kind: event.track.kind });
      event.track.onended = () => console.warn("[voice-diag] remote track ended", { remoteId, kind: event.track.kind });
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      event.track.enabled = true;
      event.track.onunmute = () => {
        console.info("Remote participant audio track unmuted", { remoteId, trackId: event.track.id });
        connectRemotePlayback(remoteId, stream);
      };
      console.info("Remote participant audio track received", { remoteId, trackId: event.track.id, readyState: event.track.readyState });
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
    pc.onsignalingstatechange = () => {
      console.info("[voice-diag] signaling state", { remoteId, state: pc.signalingState });
      if (pc.signalingState === "stable" && pendingOfferRef.current.has(remoteId)) void makeOffer(remoteId);
      renegotiateForLocalMic();
    };
    pc.oniceconnectionstatechange = () => console.info("[voice-diag] ICE state", { remoteId, state: pc.iceConnectionState });
    const statsTimer = setInterval(() => {
      void pc.getStats().then((stats) => {
        const inbound = Array.from(stats.values()).filter((item) => item.type === "inbound-rtp" && (item as any).kind === "audio").map((item) => ({ packetsReceived: (item as any).packetsReceived, bytesReceived: (item as any).bytesReceived, packetsLost: (item as any).packetsLost, jitter: (item as any).jitter, audioLevel: (item as any).audioLevel }));
        const outbound = Array.from(stats.values()).filter((item) => item.type === "outbound-rtp" && (item as any).kind === "audio").map((item) => ({ packetsSent: (item as any).packetsSent, bytesSent: (item as any).bytesSent }));
        if (inbound.length || outbound.length) console.info("[voice-diag] RTP", { remoteId, inbound, outbound });
      }).catch((error) => console.warn("[voice-diag] getStats failed", { remoteId, error }));
    }, 5000);
    peerStatsTimersRef.current.set(remoteId, statsTimer);
    pc.onicecandidate = (event) => {
      if (event.candidate) send({ from: userId, to: remoteId, kind: "candidate", candidate: event.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      console.info("[voice-diag] peer state", { remoteId, state: pc.connectionState });
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        const timer = peerStatsTimersRef.current.get(remoteId);
        if (timer) clearInterval(timer);
        peerStatsTimersRef.current.delete(remoteId);
        const remoteAudio = remoteAudioElementsRef.current.get(remoteId);
        if (remoteAudio) {
          remoteAudio.pause();
          remoteAudio.srcObject = null;
          remoteAudio.remove();
          remoteAudioElementsRef.current.delete(remoteId);
        }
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
        // Create the peer object when another participant appears, but do not
        // negotiate an empty receive-only session. Start the mesh negotiation
        // only after this client has a live microphone track (start() handles
        // every participant in the current presence snapshot).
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
          // Apply this participant's current mic state before creating the answer.
          // Otherwise an existing recvonly transceiver can answer a sendrecv offer
          // as one-way audio even though the local microphone is already active.
          const audioTransceiver = pc.getTransceivers().find((item) => item.receiver.track.kind === "audio");
          if (audioTransceiver) {
            const localTrack = streamRef.current?.getAudioTracks()[0] ?? null;
            audioTransceiver.direction = localTrack ? "sendrecv" : "recvonly";
            if (audioTransceiver.sender.track !== localTrack) await audioTransceiver.sender.replaceTrack(localTrack);
          }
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
    channelReadyRef.current = false;
    queuedSignalsRef.current = [];
    void channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ user_id: userId, joined_at: new Date().toISOString() });
        channelReadyRef.current = true;
        // Flush any offer/candidate/request generated during subscription.
        const queued = queuedSignalsRef.current.splice(0);
        for (let index = 0; index < queued.length; index++) {
          const signal = queued[index];
          try {
            const result = await channel.send({ type: "broadcast", event: "signal", payload: signal });
            if (result !== "ok") {
              queuedSignalsRef.current.push(...queued.slice(index));
              console.warn("[voice-diag] queued signaling flush not acknowledged", { status: result, remaining: queued.length - index });
              break;
            }
          } catch (error) {
            queuedSignalsRef.current.push(...queued.slice(index));
            console.warn("[voice-diag] queued signaling flush failed", error);
            break;
          }
        }
        syncPresentPeers();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        channelReadyRef.current = false;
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
      pendingOfferRef.current.clear();
      for (const timer of peerStatsTimersRef.current.values()) clearInterval(timer);
      peerStatsTimersRef.current.clear();
      for (const audio of remoteAudioElementsRef.current.values()) {
        audio.pause();
        audio.srcObject = null;
        audio.remove();
      }
      remoteAudioElementsRef.current.clear();
      remotePlaybackStreamsRef.current.clear();
      remoteStreamsRef.current.clear();
      pendingRef.current.clear();
      setRemoteStreams({});
      setRemoteSpeaking({});
      for (const analyzer of remoteAnalyzersRef.current.values()) { cancelAnimationFrame(analyzer.frame); void analyzer.context.close(); }
      remoteAnalyzersRef.current.clear();
      channelReadyRef.current = false;
      queuedSignalsRef.current = [];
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
    for (const remoteId of remoteStreamsRef.current.keys()) playRemoteAudio(remoteId);
  }, [playRemoteAudio]);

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
