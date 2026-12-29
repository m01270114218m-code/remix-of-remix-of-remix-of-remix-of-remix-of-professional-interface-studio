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
  avatarUrl?: string;
  online: boolean;
  lastSeen?: string;
  room?: string;
}

export interface ChatMessage {
  id: string;
  from: "me" | "them" | "note";
  text: string;
  time: string;
  type?: "text" | "image" | "audio";
  mediaUrl?: string;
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
  const candidates = [row?.display_name, row?.name, row?.username]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map(value => value.normalize("NFKC")
      .replace(/[\u0640\u23BD\u23AF\u2500-\u257F\uFFFD\u25A1\u25AF\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]/gu, "")
      .replace(/\p{M}/gu, "")
      .replace(/\s+/gu, " ")
      .trim());
  const name = candidates.find(Boolean) ?? (row?.uid ? "مستخدم " + row.uid : "مستخدم");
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
    avatarUrl: typeof row?.avatar_url === "string" && row.avatar_url ? row.avatar_url : typeof row?.avatar === "string" && row.avatar ? row.avatar : undefined,
    online,
    lastSeen: online ? undefined : row.last_seen_at ? relativeLastSeen(row.last_seen_at) : "غير متصل",
  };
}

function relativeLastSeen(value: string) {
  const minutes = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  return minutes < 60 ? `منذ ${minutes} دقيقة` : `منذ ${Math.floor(minutes / 60)} ساعة`;
}

function messageBody(value: unknown): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "[object Object]" || trimmed === "object Object") return "رسالة";
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try { const parsed = JSON.parse(trimmed); if (parsed && typeof parsed === "object") return messageBody(parsed); } catch { /* ordinary message text */ }
    }
    return value;
  }
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    for (const key of ["text", "content", "message", "body", "url", "path"]) {
      if (typeof row[key] === "string") return row[key] as string;
    }
    return "";
  }
  return value == null ? "" : String(value);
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
    ? await db.from("profiles").select("id,uid,public_id,display_name,name,username,avatar_url,avatar,is_online,country,metadata,updated_at,last_mic_at,last_app_at").in("id", profileIds)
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
      text: (row as any).message_type === "image" ? "📷 صورة" : (row as any).message_type === "audio" ? "🎤 رسالة صوتية" : messageBody((row as any).body),
      type: ["image", "audio"].includes(String((row as any).message_type)) ? (row as any).message_type : "text",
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
  const messages = await Promise.all((data ?? []).slice().reverse().map(async (row: any): Promise<ChatMessage> => {
    const type = ["image", "audio"].includes(String(row.message_type)) ? row.message_type as "image" | "audio" : "text";
    const mediaPath = typeof row.media_url === "string" ? row.media_url : "";
    let mediaUrl: string | undefined;
    if (type !== "text" && mediaPath) {
      if (/^https?:\/\//i.test(mediaPath)) mediaUrl = mediaPath;
      else {
        const signed = await supabase.storage.from("private-chat-media").createSignedUrl(mediaPath, 3600);
        if (signed.error) throw signed.error;
        mediaUrl = signed.data.signedUrl;
      }
    }
    return {
      id: String(row.id),
      from: row.sender_id === userId ? "me" : "them",
      text: messageBody(row.body),
      type,
      mediaUrl,
      time: formatTime(String(row.created_at)),
    };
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
  setState(emptyState);
}

export async function acceptRequest(personId: string, _time: string) {
  if (!activeUserId) throw new Error("سجل الدخول أولاً");
  const { error } = await (supabase as any).from("follows").insert({ follower_id: activeUserId, following_id: personId });
  if (error && error.code !== "23505") notifyError(error);
  await refreshAccount();
}

export interface ChatBlockStatus { blockedByMe: boolean; blockedByThem: boolean; }

export async function getChatBlockStatus(personId: string, viewerId = activeUserId): Promise<ChatBlockStatus> {
  if (!viewerId) return { blockedByMe: false, blockedByThem: false };
  const { data, error } = await (supabase as any).from("blocked_users")
    .select("user_id,blocked_user_id")
    .or(`and(user_id.eq.${viewerId},blocked_user_id.eq.${personId}),and(user_id.eq.${personId},blocked_user_id.eq.${viewerId})`);
  if (error) throw error;
  const rows = data ?? [];
  return {
    blockedByMe: rows.some((row: any) => row.user_id === viewerId && row.blocked_user_id === personId),
    blockedByThem: rows.some((row: any) => row.user_id === personId && row.blocked_user_id === viewerId),
  };
}

export async function areMutualFriends(personId: string): Promise<boolean> {
  if (!activeUserId) return false;
  const db = supabase as any;
  const [outgoing, incoming] = await Promise.all([
    db.from('follows').select('follower_id').eq('follower_id', activeUserId).eq('following_id', personId).maybeSingle(),
    db.from('follows').select('follower_id').eq('follower_id', personId).eq('following_id', activeUserId).maybeSingle(),
  ]);
  if (outgoing.error) throw outgoing.error;
  if (incoming.error) throw incoming.error;
  return !!outgoing.data && !!incoming.data;
}

async function assertChatAllowed(personId: string) {
  const status = await getChatBlockStatus(personId);
  if (status.blockedByMe || status.blockedByThem) {
    throw new Error(status.blockedByMe ? "لقد حظرت هذا المستخدم. ألغِ الحظر أولاً لإرسال الرسائل." : "لا يمكنك إرسال رسائل إلى هذا المستخدم لأنه قام بحظرك.");
  }
  if (!(await areMutualFriends(personId))) throw new Error("لستما صديقين بعد. تابع كل منكما الآخر لبدء الدردشة.");
}

export async function sendMessage(personId: string, text: string, _time: string) {
  const body = text.trim();
  if (!body || !activeUserId) return;
  await assertChatAllowed(personId);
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

export async function sendChatAttachment(personId: string, file: File, kind: "image" | "audio") {
  if (!activeUserId) throw new Error("سجل الدخول أولاً");
  await assertChatAllowed(personId);
  const maxSize = kind === "image" ? 12 * 1024 * 1024 : 25 * 1024 * 1024;
  if (file.size > maxSize) throw new Error(kind === "image" ? "حجم الصورة أكبر من 12 ميجابايت" : "حجم الصوت أكبر من 25 ميجابايت");
  const mime = (file.type || "").toLowerCase().split(";")[0].trim();
  const mimeExtension: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/mpeg": "mp3", "audio/aac": "aac", "audio/wav": "wav" };
  const extension = mimeExtension[mime] ?? file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? (kind === "image" ? "jpg" : "webm");
  if (kind === "audio" && mime && !mime.startsWith("audio/")) throw new Error("صيغة التسجيل الصوتي غير مدعومة");
  const path = `${activeUserId}/${crypto.randomUUID()}.${extension}`;
  const bucket = supabase.storage.from("private-chat-media");
  const uploaded = await bucket.upload(path, file, { contentType: file.type || (kind === "audio" ? "audio/webm" : "image/jpeg"), cacheControl: "3600", upsert: false });
  if (uploaded.error) throw uploaded.error;
  try {
    const { data: conversationId, error: conversationError } = await (supabase as any).rpc("get_or_create_private_conversation", { p_other_user_id: personId });
    if (conversationError) throw conversationError;
    if (!conversationId) throw new Error("تعذّر فتح المحادثة");
    const { error } = await (supabase as any).from("private_messages").insert({
      conversation_id: conversationId,
      sender_id: activeUserId,
      body: kind === "image" ? "صورة" : "رسالة صوتية",
      media_url: path,
      message_type: kind,
    });
    if (error) throw error;
    await Promise.all([loadChat(personId), refreshAccount()]);
  } catch (error) {
    await bucket.remove([path]);
    throw error;
  }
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

export async function fetchChatPerson(personId: string): Promise<Person | null> {
  const db = supabase as any;
  const columns = "*";
  const value = personId.trim();
  if (!value) return null;
  const lookup = async (column: string, candidate: string | number) => {
    const { data, error } = await db.from("profiles").select(columns).eq(column, candidate).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  };
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuid.test(value)) {
    const row = await lookup("id", value);
    if (row) return toPerson(row);
  }
  const numericId = value.match(/^(?:(?:uid|id)\s*[:#-]?\s*)?(\d+)$/i)?.[1];
  if (numericId) {
    const byUid = await lookup("uid", Number(numericId));
    if (byUid) return toPerson(byUid);
    const byPublicId = await lookup("public_id", numericId);
    if (byPublicId) return toPerson(byPublicId);
    return null;
  }
  for (const column of ["public_id", "username", "display_name", "name", "id"]) {
    const row = await lookup(column, value);
    if (row) return toPerson(row);
  }
  return null;
}

export async function deleteChatMessage(personId: string, messageId: string) {
  if (!activeUserId) throw new Error("سجل الدخول أولاً");
  const db = supabase as any;
  const { data: owned } = await db.from("private_messages").select("media_url")
    .eq("id", messageId).eq("sender_id", activeUserId).maybeSingle();
  const { data, error } = await db.rpc("delete_private_chat_message", { p_message_id: messageId });
  if (error) throw error;
  if (data !== true) throw new Error("لا يمكن حذف هذه الرسالة أو أنها حُذفت بالفعل");
  if (owned?.media_url) {
    const removed = await supabase.storage.from("private-chat-media").remove([owned.media_url]);
    if (removed.error) console.warn("[messages] media cleanup:", removed.error.message);
  }
  await Promise.all([loadChat(personId), refreshAccount()]);
}

export async function searchPeople(query: string): Promise<Person[]> {
  const value = query.trim();
  if (!value) return [];
  const db = supabase as any;
  // Numeric searches are exact identity lookups, never partial name matches.
  // The public account UID is the canonical ID shown throughout the app.
  const numericId = value.match(/^(?:(?:uid|id)\\s*[:#-]?\\s*)?(\\d+)$/i)?.[1];
  if (numericId) {
    const { data: byUid, error: uidError } = await db.from("profiles").select("*")
      .eq("uid", Number(numericId)).maybeSingle();
    if (uidError) throw uidError;
    if (byUid?.id && String(byUid.id) !== activeUserId) return [toPerson(byUid)];
    const { data: byPublicId, error: publicIdError } = await db.from("profiles").select("*")
      .eq("public_id", numericId).maybeSingle();
    if (publicIdError) throw publicIdError;
    return byPublicId?.id && String(byPublicId.id) !== activeUserId ? [toPerson(byPublicId)] : [];
  }
  // Query optional name fields independently so a missing column does not
  // suppress matches from the other supported profile fields.
  const pattern = value.replace(/[\\%_]/g, "\\  const db = supabase as any;
  // Query each optional identity field independently. A missing column must not
  // turn otherwise successful profile matches into a generic search failure.
  const pattern = value.replace(/[\\%_]/g, "\\$&");
  const requests: Promise<any>[] = [
    db.from("profiles").select("*").ilike("display_name", "%" + pattern + "%").limit(30),
    db.from("profiles").select("*").ilike("name", "%" + pattern + "%").limit(30),
    db.from("profiles").select("*").ilike("username", "%" + pattern + "%").limit(30),
  ];
  if (/^\\d+$/.test(value)) {
    requests.push(db.from("profiles").select("*").eq("uid", Number(value)).limit(10));
    requests.push(db.from("profiles").select("*").eq("public_id", value).limit(10));
    requests.push(db.from("profiles").select("*").eq("id", value).limit(10));
  }");
  const requests: Promise<any>[] = [
    db.from("profiles").select("*").ilike("display_name", "%" + pattern + "%").limit(30),
    db.from("profiles").select("*").ilike("name", "%" + pattern + "%").limit(30),
    db.from("profiles").select("*").ilike("username", "%" + pattern + "%").limit(30),
  ];
  const results = await Promise.all(requests);
  const successful = results.filter((result) => !result.error);
  if (!successful.length) {
    const failure = results.find((result) => result.error)?.error;
    throw failure ?? new Error("تعذر الاتصال بقاعدة بيانات المستخدمين");
  }
  const unique = new Map<string, any>();
  for (const result of successful) for (const row of result.data ?? []) {
    if (row?.id && String(row.id) !== activeUserId) unique.set(String(row.id), row);
  }
  return [...unique.values()].map(toPerson).slice(0, 30);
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
      setState(emptyState);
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
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => { void refreshAccount(); })
        .on("postgres_changes", { event: "*", schema: "public", table: "blocked_users", filter: `user_id=eq.${user.id}` }, () => { void refreshAccount(); })
        .subscribe();
    }
  }, [user?.id, loading]);

  return useSyncExternalStore(subscribe, () => state, () => emptyState);
}

export function nowTime() {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
