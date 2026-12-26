import { useEffect, useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuthUser } from "@/hooks/use-auth";

export type Gender = "male" | "female";

export interface Person {
  id: string;
  uid: string;
  name: string;
  age: number;
  gender: Gender;
  flag?: string;
  hue: number;
  emoji: string;
  online: boolean;
  lastSeen?: string;
  room?: string;
}

export interface ChatMessage {
  id: string;
  from: "me" | "them" | "note";
  text: string;
  time: string;
}

export interface ChatState {
  requests: Person[];
  friends: Person[];
  chats: Record<string, ChatMessage[]>;
  blocked: string[];
  loading: boolean;
  error: string | null;
}

export const FRIEND_NOTE = "تهانينا على أنكما أصبحتما صديقين، استمرا في الدردشة!";

const emptyState: ChatState = {
  requests: [],
  friends: [],
  chats: {},
  blocked: [],
  loading: true,
  error: null,
};

// Kept as a local fallback for offline preview; authenticated accounts always load their own rows.
const demoState: ChatState = {
  requests: [
    { id: "nour", uid: "20481735", name: "نـور ✦", age: 23, gender: "male", hue: 265, emoji: "🌙", online: false, lastSeen: "منذ 12 دقيقة" },
    { id: "layl", uid: "31760942", name: "ლ لـيـل هـادئ ლ", age: 26, gender: "male", hue: 235, emoji: "🌊", online: true },
    { id: "ward", uid: "18893054", name: "وَرد ⚘", age: 26, gender: "female", flag: "🇴🇲", hue: 140, emoji: "🌿", online: false, lastSeen: "أمس 21:40" },
  ],
  friends: [
    { id: "farah", uid: "27045618", name: "· فَـرَح ‖ 🧚", age: 35, gender: "female", flag: "🇴🇲", hue: 20, emoji: "🦋", online: true, room: "سهرة الأصدقاء" },
  ],
  chats: {
    farah: [
      { id: "m1", from: "them", text: "مرحبًا، هل جئت للتو؟", time: "23:35" },
      { id: "m2", from: "note", text: FRIEND_NOTE, time: "23:35" },
    ],
  },
  blocked: [],
  loading: false,
  error: null,
};

let state: ChatState = emptyState;
let activeUserId: string | null = null;
let activeChatId: string | null = null;
let channelUserId: string | null = null;
let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
let loadingPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setState(next: ChatState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function notifyError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  setState({ ...state, error: message, loading: false });
  throw error instanceof Error ? error : new Error(message);
}

function toPerson(row: any): Person {
  const metadata = row?.metadata && typeof row.metadata === "object" ? row.metadata : {};
  const name = row?.display_name || row?.name || row?.username || "مستخدم";
  const uid = row?.uid ?? row?.public_id ?? "";
  const online = row?.is_online === true;
  const hue = Number(metadata.avatar_hue ?? 220);
  return {
    id: String(row.id),
    uid: String(uid),
    name: String(name),
    age: Number(metadata.age ?? 0),
    gender: metadata.gender === "female" ? "female" : "male",
    flag: typeof row.country === "string" && row.country.length === 2 ? row.country : undefined,
    hue: Number.isFinite(hue) ? hue : 220,
    emoji: typeof metadata.avatar_emoji === "string" ? metadata.avatar_emoji : "👤",
    online,
    lastSeen: online ? undefined : row.last_seen_at ? relativeLastSeen(row.last_seen_at) : "غير متصل",
  };
}

function relativeLastSeen(value: string) {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  return minutes < 60 ? `منذ ${minutes} دقيقة` : `منذ ${Math.floor(minutes / 60)} ساعة`;
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("ar-EG", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}

async function fetchAccountState(userId: string) {
  const db = supabase as any;
  const [outgoing, incoming, blocks, conversations] = await Promise.all([
    db.from("follows").select("following_id").eq("follower_id", userId),
    db.from("follows").select("follower_id").eq("following_id", userId),
    db.from("blocked_users").select("blocked_user_id").eq("user_id", userId),
    db.rpc("my_conversations"),
  ]);
  for (const result of [outgoing, incoming, blocks, conversations]) {
    if (result.error) throw result.error;
  }

  const followingIds = [...new Set((outgoing.data ?? []).map((row: any) => row.following_id).filter(Boolean))];
  const followerIds = [...new Set((incoming.data ?? []).map((row: any) => row.follower_id).filter(Boolean))];
  const mutualIds = followingIds.filter((id) => followerIds.includes(id));
  const requestIds = followerIds.filter((id) => !followingIds.includes(id));
  const conversationIds = [...new Set((conversations.data ?? []).map((row: any) => String(row.user_id)).filter(Boolean))];
  const profileIds = [...new Set([...mutualIds, ...requestIds, ...conversationIds])];

  const profilesResult = profileIds.length
    ? await db.from("profiles").select("id,uid,public_id,display_name,name,username,avatar_url,avatar,is_online,country,metadata,updated_at").in("id", profileIds)
    : { data: [], error: null };
  if (profilesResult.error) throw profilesResult.error;
  const profiles = new Map((profilesResult.data ?? []).map((row: any) => [row.id, row]));

  // Keep existing chat partners visible even if they are not mutual follows.
  const contactIds = [...new Set([...mutualIds, ...conversationIds])].filter((id) => !requestIds.includes(id));
  const friends = contactIds.map((id) => profiles.get(id)).filter(Boolean).map(toPerson);
  const requests = requestIds.map((id) => profiles.get(id)).filter(Boolean).map(toPerson);
  const chats: Record<string, ChatMessage[]> = {};
  for (const row of conversations.data ?? []) {
    const otherId = String((row as any).user_id);
    chats[otherId] = [{
      id: String((row as any).message_id ?? `latest-${otherId}`),
      from: (row as any).from_me ? "me" : "them",
      text: String((row as any).body ?? ""),
      time: formatTime(String((row as any).created_at)),
    }];
  }

  return {
    requests,
    friends,
    chats,
    blocked: (blocks.data ?? []).map((row: any) => String(row.blocked_user_id)),
  };
}

async function loadAccount(userId: string) {
  if (loadingPromise && activeUserId === userId) return loadingPromise;
  activeUserId = userId;
  setState({ ...emptyState, loading: true });
  loadingPromise = fetchAccountState(userId).then((next) => {
    if (activeUserId !== userId) return;
    setState({ ...next, loading: false, error: null });
  }).catch((error) => {
    if (activeUserId === userId) setState({ ...emptyState, loading: false, error: error instanceof Error ? error.message : String(error) });
  }).finally(() => {
    loadingPromise = null;
  });
  return loadingPromise;
}

async function refreshAccount() {
  if (!activeUserId) return;
  const userId = activeUserId;
  const next = await fetchAccountState(userId);
  if (activeUserId === userId) setState({ ...next, loading: false, error: null });
}

export async function loadChat(personId: string) {
  const userId = activeUserId;
  if (!userId) return;
  activeChatId = personId;
  const { data, error } = await (supabase as any).rpc("private_chat_messages", { p_other_user_id: personId });
  if (error) notifyError(error);
  const messages = (data ?? []).slice().reverse().map((row: any): ChatMessage => ({
    id: String(row.id),
    from: row.sender_id === userId ? "me" : "them",
    text: String(row.body ?? ""),
    time: formatTime(String(row.created_at)),
  }));
  if (activeUserId === userId && activeChatId === personId) {
    setState({ ...state, chats: { ...state.chats, [personId]: messages } });
    const read = await (supabase as any).rpc("mark_private_conversation_read", { p_other_user_id: personId });
    if (read.error) console.warn("[messages] mark read:", read.error.message);
  }
}

export function getChatState() {
  return state;
}

export function resetChatStore() {
  activeUserId = null;
  activeChatId = null;
  if (realtimeChannel) void supabase.removeChannel(realtimeChannel);
  realtimeChannel = null;
  channelUserId = null;
  setState(demoState);
}

export async function acceptRequest(personId: string, _time: string) {
  if (!activeUserId) throw new Error("سجل الدخول أولاً");
  const { error } = await (supabase as any).from("follows").insert({ follower_id: activeUserId, following_id: personId });
  if (error && error.code !== "23505") notifyError(error);
  await refreshAccount();
}

export async function sendMessage(personId: string, text: string, _time: string) {
  const body = text.trim();
  if (!body || !activeUserId) return;
  if (state.blocked.includes(personId)) throw new Error("لا يمكن إرسال رسالة إلى مستخدم محظور");
  const { data: conversationId, error: conversationError } = await (supabase as any).rpc("get_or_create_private_conversation", { p_other_user_id: personId });
  if (conversationError) notifyError(conversationError);
  if (!conversationId) throw new Error("تعذّر فتح المحادثة");
  const { error } = await (supabase as any).from("private_messages").insert({
    conversation_id: conversationId,
    sender_id: activeUserId,
    body,
    message_type: "text",
  });
  if (error) notifyError(error);
  await Promise.all([loadChat(personId), refreshAccount()]);
}

export async function blockUser(personId: string) {
  if (!activeUserId) throw new Error("سجل الدخول أولاً");
  const { error } = await (supabase as any).from("blocked_users").upsert(
    { user_id: activeUserId, blocked_user_id: personId },
    { onConflict: "user_id,blocked_user_id", ignoreDuplicates: true },
  );
  if (error) notifyError(error);
  await refreshAccount();
}

export async function unblockUser(personId: string) {
  if (!activeUserId) throw new Error("سجل الدخول أولاً");
  const { error } = await (supabase as any).from("blocked_users").delete().eq("user_id", activeUserId).eq("blocked_user_id", personId);
  if (error) notifyError(error);
  await refreshAccount();
}

export function searchFriendsById(friends: Person[], query: string) {
  const digits = query.replace(/\D/g, "");
  if (!query.trim()) return friends;
  if (!digits) return [];
  return friends.filter((friend) => friend.uid.includes(digits));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useChatStore() {
  const { user, loading } = useAuthUser();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      activeUserId = null;
      activeChatId = null;
      if (realtimeChannel) void supabase.removeChannel(realtimeChannel);
      realtimeChannel = null;
      channelUserId = null;
      setState(demoState);
      return;
    }

    void loadAccount(user.id);
    if (channelUserId !== user.id) {
      if (realtimeChannel) void supabase.removeChannel(realtimeChannel);
      channelUserId = user.id;
      realtimeChannel = supabase.channel(`messenger-live:${user.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "private_messages" }, () => {
          if (activeChatId) void loadChat(activeChatId);
          void refreshAccount();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages" }, () => {
          if (activeChatId) void loadChat(activeChatId);
          void refreshAccount();
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "follows" }, () => { void refreshAccount(); })
        .on("postgres_changes", { event: "*", schema: "public", table: "blocked_users", filter: `user_id=eq.${user.id}` }, () => { void refreshAccount(); })
        .subscribe();
    }
  }, [user?.id, loading]);

  return useSyncExternalStore(subscribe, () => state, () => emptyState);
}

export function useChatMessages(personId: string) {
  const { user, loading } = useAuthUser();
  useEffect(() => {
    if (!loading && user?.id && personId) void loadChat(personId);
  }, [user?.id, loading, personId]);
  return useChatStore();
}

export function nowTime() {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
