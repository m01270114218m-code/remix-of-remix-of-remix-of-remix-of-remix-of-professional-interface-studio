import { supabase } from "@/integrations/supabase/client";

export const keys = {
  myRoom: (userId: string) => ["my-room", userId] as const,
  rooms: ["rooms"] as const,
  following: (userId: string) => ["following", userId] as const,
  moments: (userId: string | null, authorId?: string) => ["moments", userId, authorId ?? "all"] as const,
  stats: (userId: string) => ["profile-stats", userId] as const,
  followingCount: (userId: string) => ["following-count", userId] as const,
  profile: (userId: string) => ["profile", userId] as const,
  settings: (userId: string) => ["settings", userId] as const,
  blocked: (userId: string) => ["blocks", userId, "list"] as const,
  isBlocked: (userId: string, otherId: string) => ["blocks", userId, otherId] as const,
  suggestions: (userId: string) => ["suggestions", userId] as const,
  charismaRanking: ["ranking", "charisma"] as const,
  photos: (userId: string) => ["profile-photos", userId] as const,
  isAdmin: (userId: string) => ["admin", "is", userId] as const,
  allSuggestions: ["admin", "suggestions"] as const,
  bans: ["bans", "list"] as const,
  isBanned: (userId: string) => ["bans", userId] as const,
  coinBalance: (userId: string) => ["wallet", userId] as const,
  diamondBalance: (userId: string) => ["wallet-diamonds", userId] as const,
  myRecharges: (userId: string) => ["recharges", userId] as const,
  rechargeDirectory: () => ["recharge-directory"] as const,
  walletTransactions: (userId: string, currency: string) => ["wallet-transactions", userId, currency] as const,
  allRecharges: ["recharges", "all"] as const,
  bag: (userId: string) => ["bag", userId] as const,
  vip: (userId: string) => ["vip", userId] as const,
  frame: (userId: string) => ["bag", userId, "frame"] as const,
  entries: (userId: string) => ["bag", userId, "entries"] as const,
  userFollowing: (userId: string) => ["user-follows", userId, "count"] as const,
  isFollowing: (userId: string, otherId: string) => ["user-follows", userId, otherId] as const,
  daily: (userId: string) => ["daily", userId] as const,
  cp: (userId: string) => ["cp", userId] as const,
  cpPending: (userId: string) => ["cp", userId, "pending"] as const,
  families: ["families"] as const,
  family: (familyId: string) => ["families", familyId] as const,
  myFamily: (userId: string) => ["families", "of", userId] as const,
  familyRequests: (familyId: string) => ["families", familyId, "requests"] as const,
  myFamilyRequests: (userId: string) => ["families", "requested-by", userId] as const,
  familyStats: (familyId: string) => ["families", familyId, "stats"] as const,
  familyRooms: (familyId: string) => ["families", familyId, "rooms"] as const,
  topics: ["moments", "topics"] as const,
  events: ["events"] as const,
  agencies: ["agencies"] as const,
  myAgency: (userId: string) => ["agencies", "of", userId] as const,
  agencyHosts: (agencyId: string, days: number) => ["agencies", agencyId, "hosts", days] as const,
  agencyRequests: (agencyId: string) => ["agencies", agencyId, "requests"] as const,
  myAgencyRequests: (userId: string) => ["agencies", "requested-by", userId] as const,
  agencyExit: (userId: string) => ["agencies", "exit", userId] as const,
  agent: (userId: string) => ["agents", userId] as const,
  agents: ["agents", "all"] as const,
  agentTransfers: (userId: string) => ["agents", userId, "transfers"] as const,
  conversations: (userId: string) => ["messages", userId, "list"] as const,
  unreadMessages: (userId: string) => ["messages", userId, "unread"] as const,
  chat: (userId: string, otherId: string) => ["messages", userId, "chat", otherId] as const,
  friends: (userId: string) => ["user-follows", userId, "friends"] as const,
  fans: (userId: string) => ["user-follows", userId, "fans"] as const,
};

function unwrap<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export async function fetchProfile(userId: string) {
  // The legacy public.profiles schema has no gender or birthday columns.
  // Selecting either makes PostgREST reject the entire profile row.
  const profile = unwrap(
    await supabase
      .from("profiles")
      .select("id, display_name, name, avatar_url, avatar, uid, bio, vip, gift_value, role, account_status, setup_complete, level, coins, diamonds, country, location, metadata")
      .eq("id", userId)
      .maybeSingle(),
  );
  if (!profile) return profile;
  const metadata = profile.metadata && typeof profile.metadata === "object" ? profile.metadata as Record<string, unknown> : {};
  return { ...profile, gender: typeof metadata.gender === "string" ? metadata.gender : null, birthday: typeof metadata.birthday === "string" ? metadata.birthday : null };
}

export async function fetchMyRoom(userId: string) {
  return unwrap(await supabase.from("rooms").select("id, name").eq("owner_id", userId).maybeSingle());
}

export async function createRoom(userId: string, name: string) {
  const profile = unwrap(await supabase.from("profiles").select("country").eq("id", userId).maybeSingle());
  return unwrap(await supabase.from("rooms").insert({ owner_id: userId, name, country: profile?.country ?? null }).select("id, name").single());
}

export async function fetchRooms() {
  const rows: any[] = [];
  for (let from = 0; ; from += 100) {
    const page = unwrap(
      await supabase
        .from("rooms")
        .select("id, name, owner_id, cover_url, cover, country")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + 99),
    ) ?? [];
    rows.push(...page);
    if (page.length < 100) break;
  }
  if (!rows.length) return [];
  const roomIds = rows.map((room) => room.id);
  const ownerIds = [...new Set(rows.map((room) => room.owner_id).filter(Boolean))];
  const [profiles, members, gifts] = await Promise.all([
    ownerIds.length
      ? supabase.from("profiles").select("id, display_name, name, avatar_url, avatar, country").in("id", ownerIds)
      : Promise.resolve({ data: [] as any[], error: null }),
    supabase.from("room_members").select("room_id,user_id,last_seen_at").in("room_id", roomIds)
      .gte("last_seen_at", new Date(Date.now() - 120_000).toISOString()),
    supabase.from("room_gift_events").select("room_id,total_price,is_refunded,created_at").in("room_id", roomIds)
      .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);
  const profileRows = unwrap(profiles) ?? [];
  // Optional activity tables must never hide the room directory if their read policy is stricter.
  const memberRows = members.error ? [] : members.data ?? [];
  const giftRows = gifts.error ? [] : gifts.data ?? [];
  const byId = new Map(profileRows.map((profile) => [profile.id, profile]));
  const onlineByRoom = new Map<string, Set<string>>();
  for (const member of memberRows) {
    if (!member.room_id || !member.user_id) continue;
    const set = onlineByRoom.get(member.room_id) ?? new Set<string>();
    set.add(member.user_id);
    onlineByRoom.set(member.room_id, set);
  }
  const supportByRoom = new Map<string, number>();
  for (const gift of giftRows) {
    if (!gift.room_id || gift.is_refunded) continue;
    supportByRoom.set(gift.room_id, (supportByRoom.get(gift.room_id) ?? 0) + Number(gift.total_price ?? 0));
  }
  return rows.map((room) => {
    const owner = byId.get(room.owner_id);
    return {
      ...room,
      country: owner?.country ?? room.country ?? null,
      onlineCount: onlineByRoom.get(room.id)?.size ?? 0,
      supportTotal: supportByRoom.get(room.id) ?? 0,
      owner: owner ? {
        display_name: owner.display_name ?? owner.name,
        avatar_url: owner.avatar_url ?? owner.avatar,
        country: owner.country ?? null,
      } : null,
    };
  });
}

export async function fetchFollowing(userId: string) {
  return unwrap(
    await supabase
      .from("room_follows")
      .select("room_id, room:rooms!room_follows_room_id_fkey(id, name, owner:profiles!rooms_owner_id_fkey(display_name))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
  );
}

export async function followRoom(userId: string, roomId: string) {
  unwrap(await supabase.from("room_follows").insert({ user_id: userId, room_id: roomId }));
}

export async function unfollowRoom(userId: string, roomId: string) {
  unwrap(await supabase.from("room_follows").delete().eq("user_id", userId).eq("room_id", roomId));
}

const BUCKET = "moment-images";
export const MAX_MOMENT_IMAGES = 4;
export const MAX_MOMENT_TEXT = 280;

/** A moment needs text or at least one photo, within the limits. */
export function canPublishMoment(text: string, imageCount: number): boolean {
  if (text.length > MAX_MOMENT_TEXT || imageCount > MAX_MOMENT_IMAGES) return false;
  return text.trim().length > 0 || imageCount > 0;
}

export async function fetchMoments(userId: string | null, authorId?: string, authorIds?: string[], topic?: string) {
  let query = supabase
    .from("moments")
    .select("id, body, topic, created_at, author_id, image_paths, author:profiles!moments_author_id_fkey(display_name, avatar_url), moment_likes(count)")
    .order("created_at", { ascending: false })
    .order("id")
    .limit(30);
  if (authorId) query = query.eq("author_id", authorId);
  if (authorIds) query = query.in("author_id", authorIds);
  if (topic) query = query.eq("topic", topic);
  if (userId) {
    const hidden = await fetchBlockedIds(userId);
    if (hidden.length > 0) query = query.not("author_id", "in", `(${hidden.join(",")})`);
  }
  const rows = unwrap(await query) ?? [];

  let liked = new Set<string>();
  if (userId && rows.length > 0) {
    const mine =
      unwrap(
        await supabase
          .from("moment_likes")
          .select("moment_id")
          .eq("user_id", userId)
          .in(
            "moment_id",
            rows.map((r) => r.id),
          ),
      ) ?? [];
    liked = new Set(mine.map((m) => m.moment_id));
  }

  const paths = rows.flatMap((r) => r.image_paths);
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (signed.error) throw new Error(signed.error.message);
    for (const item of signed.data) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }

  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    topic: r.topic,
    createdAt: r.created_at,
    authorId: r.author_id,
    authorName: r.author?.display_name ?? "مستخدم",
    authorAvatar: r.author?.avatar_url ?? null,
    imagePaths: r.image_paths,
    images: r.image_paths.flatMap((path) => {
      const url = urls.get(path);
      return url ? [url] : [];
    }),
    likes: r.moment_likes[0]?.count ?? 0,
    liked: liked.has(r.id),
  }));
}

export type Moment = Awaited<ReturnType<typeof fetchMoments>>[number];

/** Shrinks a photo in the browser so uploads stay small. */
async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("image encode failed"))), "image/jpeg", 0.85),
  );
}

export const MAX_TOPIC = 30;

/** A topic is stored without its «#» and within the length limit; empty means no topic. */
export function cleanTopic(topic: string): string | null {
  const value = topic.replace(/#/g, "").trim().slice(0, MAX_TOPIC).trim();
  return value || null;
}

export async function fetchTopics() {
  const rows = unwrap(await supabase.from("moment_topics").select("topic, moments").order("moments", { ascending: false }).order("topic").limit(12)) ?? [];
  return rows.flatMap((r) => (r.topic ? [{ topic: r.topic, moments: r.moments ?? 0 }] : []));
}

export async function postMoment(userId: string, body: string, files: File[] = [], topic = "") {
  const paths: string[] = [];
  try {
    for (const file of files) {
      const blob = await shrinkImage(file);
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw new Error(up.error.message);
      paths.push(path);
    }
    unwrap(await supabase.from("moments").insert({ author_id: userId, body: body.trim(), image_paths: paths, topic: cleanTopic(topic) }));
  } catch (err) {
    if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
    throw err;
  }
}

export async function deleteMoment(moment: { id: string; imagePaths: string[] }) {
  unwrap(await supabase.from("moments").delete().eq("id", moment.id));
  if (moment.imagePaths.length > 0) await supabase.storage.from(BUCKET).remove(moment.imagePaths);
}

export async function setMomentLike(userId: string, momentId: string, like: boolean) {
  if (like) unwrap(await supabase.from("moment_likes").insert({ user_id: userId, moment_id: momentId }));
  else unwrap(await supabase.from("moment_likes").delete().eq("user_id", userId).eq("moment_id", momentId));
}

export type Gender = "male" | "female";
export const GENDER_LABEL: Record<Gender, string> = { male: "ذكر", female: "أنثى" };

export function asGender(value: string | null | undefined): Gender | null {
  return value === "male" || value === "female" ? value : null;
}

export async function updateProfile(userId: string, values: { display_name?: string; bio?: string; gender?: Gender; birthday?: string; country?: string }) {
  const { gender, birthday, ...columns } = values;
  const update: any = { ...columns, updated_at: new Date().toISOString() };
  if (gender !== undefined || birthday !== undefined) {
    const current = unwrap(await supabase.from("profiles").select("metadata").eq("id", userId).single());
    const metadata = current?.metadata && typeof current.metadata === "object" ? current.metadata as Record<string, unknown> : {};
    update.metadata = { ...metadata, ...(gender !== undefined ? { gender } : {}), ...(birthday !== undefined ? { birthday } : {}) };
  }
  const saved = unwrap(await supabase.from("profiles").update(update).eq("id", userId).select("id").maybeSingle());
  if (!saved?.id) throw new Error("لم يتم حفظ البيانات؛ تأكد من تسجيل الدخول ثم حاول مرة أخرى");
}

/** Full years between a yyyy-mm-dd birthday and today. */
export function ageFrom(birthday: string, today: Date): number {
  const [y = 0, m = 1, d = 1] = birthday.split("-").map(Number);
  const hadBirthday = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  return today.getFullYear() - y - (hadBirthday ? 0 : 1);
}

/** A birthday is a real past date that gives an age of at most 120. */
export function isValidBirthday(birthday: string, today: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || Number.isNaN(new Date(birthday).getTime())) return false;
  const age = ageFrom(birthday, today);
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return birthday <= iso && age <= 120;
}

const PROFILE_BUCKET = "profile-photos";
/** Photo places on «معلومات شخصية»: 0 cover, 1 daily life, 2 travel, 3-5 extra. */
export const PROFILE_PHOTO_SLOTS = [0, 1, 2, 3, 4, 5] as const;
// The picture's link is saved on the profile and shown everywhere, so it stays valid for years.
const AVATAR_LINK_SECONDS = 60 * 60 * 24 * 365 * 5;

async function uploadProfileImage(userId: string, file: File): Promise<string> {
  const blob = await shrinkImage(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(PROFILE_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw new Error(up.error.message);
  return path;
}

export async function setAvatar(userId: string, file: File, previousUrl: string | null) {
  const path = await uploadProfileImage(userId, file);
  const signed = await supabase.storage.from(PROFILE_BUCKET).createSignedUrl(path, AVATAR_LINK_SECONDS);
  if (signed.error) throw new Error(signed.error.message);
  unwrap(await supabase.from("profiles").update({ avatar_url: signed.data.signedUrl }).eq("id", userId));
  const previous = previousUrl?.match(/\/object\/sign\/profile-photos\/([^?]+)/)?.[1];
  if (previous) await supabase.storage.from(PROFILE_BUCKET).remove([decodeURIComponent(previous)]);
}

export async function fetchProfilePhotos(userId: string) {
  const rows = unwrap(await supabase.from("profile_photos").select("slot, path").eq("user_id", userId).order("slot")) ?? [];
  if (rows.length === 0) return [];
  const signed = await supabase.storage.from(PROFILE_BUCKET).createSignedUrls(
    rows.map((r) => r.path),
    3600,
  );
  if (signed.error) throw new Error(signed.error.message);
  const urls = new Map(signed.data.flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
  return rows.flatMap((r) => {
    const url = urls.get(r.path);
    return url ? [{ slot: r.slot, path: r.path, url }] : [];
  });
}

export async function setProfilePhoto(userId: string, slot: number, file: File, previousPath: string | null) {
  const path = await uploadProfileImage(userId, file);
  unwrap(await supabase.from("profile_photos").upsert({ user_id: userId, slot, path }));
  if (previousPath) await supabase.storage.from(PROFILE_BUCKET).remove([previousPath]);
}

export async function removeProfilePhoto(userId: string, slot: number, path: string) {
  unwrap(await supabase.from("profile_photos").delete().eq("user_id", userId).eq("slot", slot));
  await supabase.storage.from(PROFILE_BUCKET).remove([path]);
}

function count(res: { count: number | null; error: { message: string } | null }): number {
  if (res.error) throw new Error(res.error.message);
  return res.count ?? 0;
}

/** Totals shown on a profile: posts and the likes those posts received. */
export async function fetchProfileStats(userId: string) {
  const [moments, likes] = await Promise.all([
    supabase.from("moments").select("id", { count: "exact", head: true }).eq("author_id", userId),
    supabase
      .from("moment_likes")
      .select("moment_id, moments!moment_likes_moment_id_fkey!inner(author_id)", { count: "exact", head: true })
      .eq("moments.author_id", userId),
  ]);
  return { moments: count(moments), likes: count(likes) };
}

/** Rooms the signed-in user follows; readable only for their own account. */
export async function fetchFollowingCount(userId: string) {
  return count(await supabase.from("room_follows").select("room_id", { count: "exact", head: true }).eq("user_id", userId));
}

const rtf = typeof Intl !== "undefined" ? new Intl.RelativeTimeFormat("ar", { numeric: "auto" }) : null;

export function timeAgo(iso: string, now: number): string {
  const diff = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(diff);
  if (!rtf) return "";
  if (abs < 60) return "الآن";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

/* ---- Settings: notifications, blacklist, suggestions ---- */

export const DEFAULT_NOTIFY = { notify_messages: true, notify_likes: true, notify_follows: true };
export type NotifySettings = typeof DEFAULT_NOTIFY;

export async function fetchSettings(userId: string): Promise<NotifySettings> {
  const row = unwrap(
    await supabase.from("user_settings").select("notify_messages, notify_likes, notify_follows").eq("user_id", userId).maybeSingle(),
  );
  return row ?? DEFAULT_NOTIFY;
}

export async function saveSettings(userId: string, values: NotifySettings) {
  unwrap(await supabase.from("user_settings").upsert({ user_id: userId, ...values, updated_at: new Date().toISOString() }));
}

/** You can block any account except your own, and only when signed in. */
export function canBlock(userId: string | null, otherId: string): boolean {
  return !!userId && userId !== otherId;
}

async function fetchBlockedIds(userId: string): Promise<string[]> {
  const rows = unwrap(await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", userId).limit(1000)) ?? [];
  return rows.map((r) => r.blocked_id);
}

export async function fetchBlocked(userId: string) {
  return (
    unwrap(
      await supabase
        .from("user_blocks")
        .select("blocked_id, blocked:profiles!user_blocks_blocked_id_fkey(display_name, avatar_url, public_id)")
        .eq("blocker_id", userId)
        .order("created_at", { ascending: false })
        .order("blocked_id")
        .limit(200),
    ) ?? []
  );
}

export async function isBlocked(userId: string, otherId: string) {
  return (
    count(await supabase.from("user_blocks").select("blocked_id", { count: "exact", head: true }).eq("blocker_id", userId).eq("blocked_id", otherId)) > 0
  );
}

export async function blockUser(userId: string, otherId: string) {
  if (!canBlock(userId, otherId)) throw new Error("cannot block this account");
  unwrap(await supabase.from("user_blocks").upsert({ blocker_id: userId, blocked_id: otherId }, { ignoreDuplicates: true }));
}

export async function unblockUser(userId: string, otherId: string) {
  unwrap(await supabase.from("user_blocks").delete().eq("blocker_id", userId).eq("blocked_id", otherId));
}

export const MAX_SUGGESTION = 280;
export const SUGGESTION_KINDS = ["اقتراح", "سؤال", "مشكلة في البرنامج", "شحن غير طبيعي"] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];

/** A suggestion needs a chosen problem type, some text and at most 280 characters. */
export function canSendSuggestion(kind: SuggestionKind | null, text: string): boolean {
  const length = text.trim().length;
  return kind !== null && length > 0 && length <= MAX_SUGGESTION;
}

export async function sendSuggestion(userId: string, kind: SuggestionKind, body: string) {
  unwrap(await supabase.from("suggestions").insert({ user_id: userId, body: `${kind}: ${body.trim()}` }));
}

export async function fetchSuggestions(userId: string) {
  return (
    unwrap(
      await supabase.from("suggestions").select("id, body, created_at").eq("user_id", userId).order("created_at", { ascending: false }).order("id").limit(20),
    ) ?? []
  );
}

/* ---- Rankings ---- */

export const RANK_LIMIT = 100;

/** Top accounts by charisma: the likes their moments received. */
export async function fetchCharismaRanking() {
  const rows =
    unwrap(
      await supabase
        .from("charisma_ranking")
        .select("id, display_name, avatar_url, public_id, charisma")
        .order("charisma", { ascending: false })
        .order("public_id")
        .limit(RANK_LIMIT),
    ) ?? [];
  return rows.flatMap((r) =>
    r.id ? [{ id: r.id, name: r.display_name ?? "مستخدم", avatar: r.avatar_url, publicId: r.public_id, score: r.charisma ?? 0 }] : [],
  );
}

/* ---- Manager: moderation, bans, all suggestions ---- */

/** Whether the account is a manager; the database enforces it on every manager action. */
export async function fetchIsAdmin(userId: string) {
  return count(await supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("user_id", userId).in("role", ["admin", "super_admin"])) > 0;
}

/** Only a manager can ban, and never their own account. */
export function canBan(isAdmin: boolean, adminId: string | null, otherId: string): boolean {
  return isAdmin && !!adminId && adminId !== otherId;
}

/** Readable for the account itself and for managers. */
export async function fetchIsBanned(userId: string) {
  return count(await supabase.from("user_bans").select("user_id", { count: "exact", head: true }).eq("user_id", userId)) > 0;
}

export async function banUser(_adminId: string, userId: string) {
  const db = supabase as any;
  unwrap(await db.rpc("admin_set_user_ban", { p_user_id: userId, p_banned: true, p_reason: "حظر من لوحة الإدارة" }));
}

export async function unbanUser(userId: string) {
  const db = supabase as any;
  unwrap(await db.rpc("admin_set_user_ban", { p_user_id: userId, p_banned: false, p_reason: "فك الحظر من لوحة الإدارة" }));
}

export async function fetchBans() {
  const rows = unwrap(
    await supabase
      .from("profiles")
      .select("id, updated_at, display_name, avatar_url, uid")
      .eq("banned", true)
      .order("updated_at", { ascending: false })
      .limit(200),
  ) ?? [];
  return rows.map((profile) => ({
    user_id: profile.id,
    created_at: profile.updated_at,
    banned: { display_name: profile.display_name, avatar_url: profile.avatar_url, public_id: profile.uid },
  }));
}

export async function fetchAllSuggestions() {
  return (
    unwrap(
      await supabase
        .from("suggestions")
        .select("id, body, created_at, user_id, sender:profiles!suggestions_user_id_fkey(display_name, public_id)")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100),
    ) ?? []
  );
}

export async function deleteRoom(roomId: string) {
  unwrap(await supabase.from("rooms").delete().eq("id", roomId));
}

/* ---- Wallet: coin balance and recharge requests decided by a manager ---- */

export async function fetchCoinBalance(userId: string) {
  const row = unwrap(await supabase.from("wallets").select("coins").eq("user_id", userId).maybeSingle());
  return Number(row?.coins ?? 0);
}

export async function fetchDiamondBalance(userId: string) {
  const row = unwrap(await (supabase as any).from("wallets").select("diamonds").eq("user_id", userId).maybeSingle());
  return Number(row?.diamonds ?? 0);
}

export async function exchangeDiamondsForCoins(coins: number) {
  return unwrap(await (supabase as any).rpc("exchange_diamonds_for_coins", { p_coins: coins }));
}

/** Packages are managed by the finance panel; never hard-code client-side coin prices. */
export type RechargePackage = {
  id: string;
  name: string;
  base_coins: number;
  bonus_coins: number;
  total_coins: number | null;
  price_usd: number;
  local_prices: Record<string, { amount?: number; currency?: string }>;
};

export async function fetchRechargeDirectory() {
  return unwrap(await (supabase as any).rpc("get_recharge_directory")) ?? [];
}

export async function fetchRechargePackages(): Promise<RechargePackage[]> {
  return unwrap(
    await (supabase as any)
      .from("recharge_packages")
      .select("id,name,base_coins,bonus_coins,total_coins,price_usd,local_prices")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("id")
      .limit(50),
  ) ?? [];
}

/** Create a pending package request through the protected database RPC (direct INSERT is not permitted by RLS). */
export type RechargePaymentMethod = {
  id: string;
  name: string;
  description: string | null;
  payment_url: string | null;
  fee_percent: number;
  minimum_amount: number;
  maximum_amount: number;
  countries: string[];
  verification_mode: string;
  currency_code: string;
};

export async function fetchRechargePaymentMethods() {
  return unwrap(await (supabase as any).from("payment_methods")
    .select("id,name,description,payment_url,fee_percent,minimum_amount,maximum_amount,countries,verification_mode,currency_code")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })) as RechargePaymentMethod[];
}

export async function requestRecharge(packageId: string, paymentMethodId: string | null = null, note = "") {
  return unwrap(await (supabase as any).rpc("request_package_recharge", {
    p_package_id: packageId,
    p_payment_method_id: paymentMethodId,
    p_note: note,
  }));
}

export async function fetchMyRecharges(userId: string) {
  return (
    unwrap(
      await (supabase as any)
        .from("recharge_requests")
        .select("id,coins,status,created_at,price,price_usd,price_local,currency_code")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100),
    ) ?? []
  );
}

export async function fetchWalletTransactions(userId: string, currency: "coins" | "diamonds") {
  return (
    unwrap(
      await (supabase as any)
        .from("wallet_transactions")
        .select("id,transaction_type,amount,currency,reference_type,reference_id,metadata,created_at")
        .eq("user_id", userId)
        .eq("currency", currency)
        .order("created_at", { ascending: false })
        .limit(100),
    ) ?? []
  );
}

export async function fetchAllRecharges() {
  return (
    unwrap(
      await supabase
        .from("recharge_requests")
        .select("id, coins, status, created_at, user_id, requester:profiles!recharge_requests_user_id_fkey(display_name, avatar_url, public_id)")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100),
    ) ?? []
  );
}

/** Manager only: approving adds the coins to the account's balance; the database refuses anyone else. */
export async function decideRecharge(requestId: string, approve: boolean) {
  unwrap(await supabase.rpc("decide_recharge", { _request_id: requestId, _approve: approve }));
}

/* ---- Store purchases and VIP, paid from the coin balance inside the database ---- */

/** Buys a store item for its listed price; the database refuses when the balance is short. */
export async function buyStoreItem(itemId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) {
    throw new Error("العنصر غير مرتبط بكتالوج الشراء. حدّث المتجر وحاول مرة أخرى.");
  }
  unwrap(await supabase.rpc("purchase_catalog_item_with_vip_discount", { p_catalog_id: itemId }));
}

/** Resolve the account's actual catalog purchases, including permanent items and uploaded media. */
export async function fetchBag(userId: string) {
  const now = new Date().toISOString();
  const owned = unwrap(
    await supabase
      .from("user_items")
      .select("catalog_id,expires_at,created_at,quantity,equipped")
      .eq("user_id", userId)
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order("created_at", { ascending: false })
      .order("catalog_id")
      .limit(300),
  ) ?? [];
  const catalogIds = [...new Set(owned.map((item) => item.catalog_id).filter((id): id is string => !!id))];
  if (!catalogIds.length) return [];

  const catalog = unwrap(
    await (supabase as any).from("app_catalog").select("id,name,kind,price,asset_id,duration_days").in("id", catalogIds),
  ) ?? [];
  const assetIds = [...new Set(catalog.map((item) => item.asset_id).filter((id): id is string => !!id))];
  const assets = assetIds.length
    ? unwrap(await (supabase as any).from("app_assets").select("id,storage_path,mime_type").in("id", assetIds).eq("is_active", true)) ?? []
    : [];
  const signed = assets.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(assets.map((asset) => asset.storage_path), 604800)) ?? []
    : [];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  const urlByPath = new Map(signed.map((item) => [item.path, item.signedUrl]));
  const catalogById = new Map(catalog.map((item) => [item.id, item]));

  return owned.flatMap((ownedItem) => {
    const item = catalogById.get(ownedItem.catalog_id);
    const asset = item?.asset_id ? assetById.get(item.asset_id) : null;
    const image = asset ? urlByPath.get(asset.storage_path) : null;
    return item && image ? [{
      catalog_id: item.id,
      name: item.name,
      kind: item.kind,
      price: Number(item.price ?? 0),
      image,
      mimeType: asset?.mime_type ?? "",
      duration_days: item.duration_days,
      expires_at: ownedItem.expires_at,
      quantity: ownedItem.quantity,
      equipped: ownedItem.equipped,
    }] : [];
  });
}

/** The account's running VIP membership, or null when it has none or it ended. */
export async function fetchVip(userId: string) {
  return unwrap(
    await supabase.from("user_vip").select("level, expires_at").eq("user_id", userId).gt("expires_at", new Date().toISOString()).maybeSingle(),
  );
}

export async function buyVip(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 6) throw new Error("مستوى VIP غير صحيح");
  unwrap(await supabase.rpc("purchase_vip", { p_level: level }));
}

/** The picture frame an account wears: its newest running frame from the store, or null. */
export type ProfileCatalogAsset = { id: string; name: string; url: string; mimeType: string; kind: "frame" | "entry" | "badge"; durationMs?: number; animationSpeed?: number };

async function fetchEquippedCatalogAssets(userId: string, kind: "frame" | "entry" | "badge", limit: number) {
  const owned = unwrap(await supabase.from("user_items")
    .select("catalog_id,expires_at,created_at")
    .eq("user_id", userId)
    .eq("equipped", true)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("created_at", { ascending: false })
    .limit(limit)) ?? [];
  const ids = [...new Set(owned.map((item) => item.catalog_id).filter((id): id is string => !!id))];
  if (!ids.length) return [] as ProfileCatalogAsset[];

  const catalog = unwrap(await supabase.from("app_catalog")
    .select("id,name,kind,asset_id")
    .in("id", ids)
    .eq("kind", kind)
    .eq("enabled", true)) ?? [];
  const assetIds = [...new Set(catalog.map((item) => item.asset_id).filter((id): id is string => !!id))];
  if (!assetIds.length) return [] as ProfileCatalogAsset[];

  const assets = unwrap(await supabase.from("app_assets")
    .select("id,storage_path,mime_type")
    .in("id", assetIds)
    .eq("is_active", true)) ?? [];
  const presentation = assetIds.length
    ? unwrap(await (supabase as any).from("asset_presentation_controls").select("asset_id,duration_ms,animation_speed").in("asset_id", assetIds)) ?? []
    : [];
  const signed = assets.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(assets.map((asset) => asset.storage_path), 604800))
    : [];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  const urlByPath = new Map((signed ?? []).map((item) => [item.path, item.signedUrl]));
  const presentationById = new Map(presentation.map((item: any) => [item.asset_id, item]));
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  return ids.flatMap((id) => {
    const item = catalogById.get(id);
    const asset = item?.asset_id ? assetById.get(item.asset_id) : null;
    const url = asset ? urlByPath.get(asset.storage_path) : null;
    const controls = item?.asset_id ? presentationById.get(item.asset_id) as any : null;
    return item && asset && url ? [{
      id: item.id,
      name: item.name,
      url,
      mimeType: asset.mime_type ?? "",
      kind,
      durationMs: Number(controls?.duration_ms ?? 0),
      animationSpeed: Number(controls?.animation_speed ?? 1),
    }] : [];
  });
}

export async function fetchFrame(userId: string) {
  const frames = await fetchEquippedCatalogAssets(userId, "frame", 20);
  return frames[0] ?? null;
}

/** Equipped entrance assets, resolved from the same catalog the admin panel manages. */
export async function fetchEntries(userId: string) {
  return fetchEquippedCatalogAssets(userId, "entry", 20);
}

/** Equipped profile badge from the same public catalog used by the in-app asset center. */
export async function fetchBadge(userId: string) {
  const badges = await fetchEquippedCatalogAssets(userId, "badge", 20);
  return badges[0] ?? null;
}

/* ---- Daily sign-in ---- */

export const DAILY_WAIT_MS = 24 * 60 * 60 * 1000;

/** The daily sign-in opens again 24 hours after the last one. */
export function dailyAvailable(lastAt: string | null, now: number): boolean {
  return !lastAt || now - new Date(lastAt).getTime() >= DAILY_WAIT_MS;
}

/** The account's last daily sign-in and its day in the 7-day run, or null before the first one. */
export async function fetchDaily(userId: string) {
  return unwrap(await supabase.from("daily_checkins").select("last_at, day").eq("user_id", userId).maybeSingle());
}

/** Records today's sign-in; the database refuses a second one within 24 hours. Returns the day reached. */
export async function dailyCheckIn() {
  return unwrap(await supabase.rpc("daily_check_in"));
}

/* ---- Following other accounts ---- */

/** A signed-in account can follow any account except itself. */
export function canFollow(userId: string | null, otherId: string): boolean {
  return !!userId && userId !== otherId;
}

/** How many accounts this account follows. */
export async function fetchUserFollowingCount(userId: string) {
  return count(await supabase.from("user_follows").select("followed_id", { count: "exact", head: true }).eq("follower_id", userId));
}

export async function fetchIsFollowing(userId: string, otherId: string) {
  return count(await supabase.from("user_follows").select("followed_id", { count: "exact", head: true }).eq("follower_id", userId).eq("followed_id", otherId)) > 0;
}

export async function followUser(userId: string, otherId: string) {
  unwrap(await supabase.from("user_follows").upsert({ follower_id: userId, followed_id: otherId }));
}

export async function unfollowUser(userId: string, otherId: string) {
  unwrap(await supabase.from("user_follows").delete().eq("follower_id", userId).eq("followed_id", otherId));
}

/* ---- Families ---- */

export const FAMILY_MAX_MEMBERS = 30;
export const FAMILY_NAME_MAX = 30;
export const FAMILY_BADGE_MAX = 15;
export const FAMILY_STATEMENT_MAX = 60;
export const FAMILY_ANNOUNCEMENT_MAX = 300;
/** A family's name and its badge can each be changed once a month. */
export const FAMILY_RENAME_WAIT_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether the name (or badge) last changed at `changedAt` can be changed again now. */
export function canRenameFamily(changedAt: string | null, now: number): boolean {
  return changedAt === null || now - new Date(changedAt).getTime() >= FAMILY_RENAME_WAIT_MS;
}

/** A family needs a name of 1-30 letters and a badge of 1-15 letters. */
export function canCreateFamily(name: string, badge: string): boolean {
  const n = name.trim().length;
  const b = badge.trim().length;
  return n >= 1 && n <= FAMILY_NAME_MAX && b >= 1 && b <= FAMILY_BADGE_MAX;
}

export type FamilyJoin = "member" | "elsewhere" | "full" | "join" | "request" | "requested";

/** What an account can do with a family: one family at a time, 30 members at most, approval when the family asks for it. */
export function familyJoinState(family: { id: string; approval_required: boolean; members: number }, myFamilyId: string | null, requested: boolean): FamilyJoin {
  if (myFamilyId === family.id) return "member";
  if (myFamilyId) return "elsewhere";
  if (family.members >= FAMILY_MAX_MEMBERS) return "full";
  if (!family.approval_required) return "join";
  return requested ? "requested" : "request";
}

const FAMILY_COLUMNS = "id, name, badge, logo_url, approval_required, public_id, owner_id, statement, announcement, name_changed_at, badge_changed_at";

/** Every family, the one with the most members first. */
export async function fetchFamilies() {
  const rows = unwrap(await supabase.from("families").select(`${FAMILY_COLUMNS}, family_members(count)`).order("created_at").order("id").limit(200)) ?? [];
  return rows
    .map(({ family_members, ...family }) => ({ ...family, members: family_members[0]?.count ?? 0 }))
    .sort((a, b) => b.members - a.members);
}

export async function fetchFamily(familyId: string) {
  const family = unwrap(await supabase.from("families").select(FAMILY_COLUMNS).eq("id", familyId).maybeSingle());
  if (!family) return null;
  const rows =
    unwrap(
      await supabase
        .from("family_members")
        .select("user_id, member:profiles!family_members_user_id_fkey(display_name, avatar_url, public_id)")
        .eq("family_id", familyId)
        .order("joined_at")
        .order("user_id")
        .limit(FAMILY_MAX_MEMBERS),
    ) ?? [];
  const members = rows.map((r) => ({ id: r.user_id, name: r.member?.display_name ?? "مستخدم", avatar: r.member?.avatar_url ?? null, publicId: r.member?.public_id ?? null }));
  return { ...family, members };
}

/** The family an account belongs to, or null. */
export async function fetchMyFamily(userId: string) {
  const row = unwrap(
    await supabase.from("family_members").select("family:families!family_members_family_id_fkey(id, name, badge, logo_url)").eq("user_id", userId).maybeSingle(),
  );
  return row?.family ?? null;
}

/** Ids of the families the account has asked to join. */
export async function fetchMyFamilyRequests(userId: string) {
  return (unwrap(await supabase.from("family_requests").select("family_id").eq("user_id", userId).limit(200)) ?? []).map((r) => r.family_id);
}

/** Join requests waiting for the owner; readable only by the family's owner. */
export async function fetchFamilyRequests(familyId: string) {
  const rows =
    unwrap(
      await supabase
        .from("family_requests")
        .select("user_id, created_at, requester:profiles!family_requests_user_id_fkey(display_name, avatar_url, public_id)")
        .eq("family_id", familyId)
        .order("created_at")
        .order("user_id")
        .limit(100),
    ) ?? [];
  return rows.map((r) => ({ id: r.user_id, name: r.requester?.display_name ?? "مستخدم", avatar: r.requester?.avatar_url ?? null, publicId: r.requester?.public_id ?? null }));
}

export async function createFamily(userId: string, values: { name: string; badge: string; approvalRequired: boolean; logo: File | null }) {
  let logo_url: string | null = null;
  if (values.logo) {
    const path = await uploadProfileImage(userId, values.logo);
    const signed = await supabase.storage.from(PROFILE_BUCKET).createSignedUrl(path, AVATAR_LINK_SECONDS);
    if (signed.error) throw new Error(signed.error.message);
    logo_url = signed.data.signedUrl;
  }
  const row = unwrap(
    await supabase
      .from("families")
      .insert({ owner_id: userId, name: values.name.trim(), badge: values.badge.trim(), approval_required: values.approvalRequired, logo_url })
      .select("id")
      .single(),
  );
  if (!row) throw new Error("family was not created");
  return row.id;
}

type FamilyEdit = { name: string; badge: string; statement: string; announcement: string; approvalRequired: boolean; logo: File | null };

/** The owner's edit of a family. The name and badge are sent only when they changed, since each change starts a month's wait. */
export async function updateFamily(family: { id: string; owner_id: string; name: string; badge: string; logo_url: string | null }, values: FamilyEdit) {
  const name = values.name.trim();
  const badge = values.badge.trim();
  let logo_url = family.logo_url;
  if (values.logo) {
    const path = await uploadProfileImage(family.owner_id, values.logo);
    const signed = await supabase.storage.from(PROFILE_BUCKET).createSignedUrl(path, AVATAR_LINK_SECONDS);
    if (signed.error) throw new Error(signed.error.message);
    logo_url = signed.data.signedUrl;
  }
  unwrap(
    await supabase
      .from("families")
      .update({
        ...(name !== family.name ? { name } : {}),
        ...(badge !== family.badge ? { badge } : {}),
        statement: values.statement.trim(),
        announcement: values.announcement.trim(),
        approval_required: values.approvalRequired,
        logo_url,
      })
      .eq("id", family.id),
  );
  if (values.logo) {
    const previous = family.logo_url?.match(/\/object\/sign\/profile-photos\/([^?]+)/)?.[1];
    if (previous) await supabase.storage.from(PROFILE_BUCKET).remove([decodeURIComponent(previous)]);
  }
}

/** The rooms owned by a family's members. */
export async function fetchFamilyRooms(memberIds: string[]) {
  if (memberIds.length === 0) return [];
  const rows =
    unwrap(
      await supabase
        .from("rooms")
        .select("id, name, public_id, owner_id, owner:profiles!rooms_owner_id_fkey(display_name, avatar_url)")
        .in("owner_id", memberIds)
        .order("created_at")
        .order("id")
        .limit(FAMILY_MAX_MEMBERS),
    ) ?? [];
  return rows.map((r) => ({ id: r.id, name: r.name, ownerId: r.owner_id, ownerName: r.owner?.display_name ?? "مستخدم", cover: r.owner?.avatar_url ?? null }));
}

/** Each member's join date, number of moments and likes received, counted in the database. */
export async function fetchFamilyStats(familyId: string) {
  const rows = unwrap(await supabase.rpc("family_member_stats", { _family_id: familyId })) ?? [];
  return rows.map((r) => ({ id: r.user_id, joinedAt: r.joined_at, moments: Number(r.moments), likes: Number(r.likes) }));
}

/** Adds a member: the account itself to an open family, or a requester accepted by the owner. */
export async function addFamilyMember(familyId: string, userId: string) {
  unwrap(await supabase.from("family_members").insert({ family_id: familyId, user_id: userId }));
}

/** Removes a member: the account leaving, or a member removed by the owner. */
export async function removeFamilyMember(familyId: string, userId: string) {
  unwrap(await supabase.from("family_members").delete().eq("family_id", familyId).eq("user_id", userId));
}

export async function requestFamily(familyId: string, userId: string) {
  unwrap(await supabase.from("family_requests").insert({ family_id: familyId, user_id: userId }));
}

/** Withdraws a request, or rejects it when the owner calls it. */
export async function removeFamilyRequest(familyId: string, userId: string) {
  unwrap(await supabase.from("family_requests").delete().eq("family_id", familyId).eq("user_id", userId));
}

export async function deleteFamily(familyId: string) {
  unwrap(await supabase.from("families").delete().eq("id", familyId));
}

/* ---- CP ---- */

export type CpAction = "none" | "confess" | "sent" | "incoming";

/** What a visitor can do on someone's profile: confess only when both are free, and once per pair. */
export function cpAction(viewerId: string | null, profileId: string, viewerHasCp: boolean, profileHasCp: boolean, pending: "sent" | "incoming" | null): CpAction {
  if (!viewerId || viewerId === profileId || viewerHasCp || profileHasCp) return "none";
  return pending ?? "confess";
}

const CP_COLUMNS =
  "requester_id, partner_id, requester:profiles!cp_links_requester_id_fkey(display_name, avatar_url), partner:profiles!cp_links_partner_id_fkey(display_name, avatar_url)";

type CpRow = {
  requester_id: string;
  partner_id: string;
  requester: { display_name: string; avatar_url: string | null } | null;
  partner: { display_name: string; avatar_url: string | null } | null;
};

function cpOther(row: CpRow, userId: string) {
  const sent = row.requester_id === userId;
  const other = sent ? row.partner : row.requester;
  return {
    requesterId: row.requester_id,
    partnerId: row.partner_id,
    direction: sent ? ("sent" as const) : ("incoming" as const),
    id: sent ? row.partner_id : row.requester_id,
    name: other?.display_name ?? "مستخدم",
    avatar: other?.avatar_url ?? null,
  };
}

/** The account's accepted CP partner, or null. */
export async function fetchCp(userId: string) {
  const row = unwrap(
    await supabase.from("cp_links").select(CP_COLUMNS).eq("accepted", true).or(`requester_id.eq.${userId},partner_id.eq.${userId}`).limit(1).maybeSingle(),
  );
  return row ? cpOther(row, userId) : null;
}

/** Confessions the account sent or received that are still waiting. */
export async function fetchCpPending(userId: string) {
  const rows =
    unwrap(
      await supabase
        .from("cp_links")
        .select(CP_COLUMNS)
        .eq("accepted", false)
        .or(`requester_id.eq.${userId},partner_id.eq.${userId}`)
        .order("created_at")
        .order("requester_id")
        .limit(100),
    ) ?? [];
  return rows.map((row) => cpOther(row, userId));
}

export async function sendCp(userId: string, otherId: string) {
  unwrap(await supabase.from("cp_links").insert({ requester_id: userId, partner_id: otherId }));
}

export async function acceptCp(requesterId: string, userId: string) {
  unwrap(await supabase.from("cp_links").update({ accepted: true }).eq("requester_id", requesterId).eq("partner_id", userId));
}

/** Cancels or rejects a confession, or ends an accepted CP. */
export async function removeCp(requesterId: string, partnerId: string) {
  unwrap(await supabase.from("cp_links").delete().eq("requester_id", requesterId).eq("partner_id", partnerId));
}

/* ---- Agencies: a manager activates them, hosts ask to join ---- */

const cairoDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(date);

/** After leaving an agency, another one can be requested from the following day (Cairo time). */
export function canRequestAfterExit(leftAt: string | null, now: Date): boolean {
  return !leftAt || cairoDay(now) > cairoDay(new Date(leftAt));
}

const AGENCY_FIELDS = "id, owner_id, name, announcement, status, public_id, logo_url, agency_members(count), owner:profiles!agencies_owner_id_fkey(display_name, public_id)";

function toAgency<T extends { agency_members: { count: number }[] }>(row: T) {
  return { ...row, hosts: row.agency_members[0]?.count ?? 0 };
}

export async function fetchAgencies() {
  return (unwrap(await supabase.from("agencies").select(AGENCY_FIELDS).order("public_id").limit(100)) ?? []).map(toAgency);
}

export type Agency = Awaited<ReturnType<typeof fetchAgencies>>[number];

export async function findAgency(publicId: number) {
  const row = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS).eq("public_id", publicId).eq("status", "approved").maybeSingle());
  return row ? toAgency(row) : null;
}

/** The agency the account runs (activated by a manager) or hosts for; null when neither. */
export async function fetchMyAgency(userId: string) {
  const owned = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS).eq("owner_id", userId).eq("status", "approved").maybeSingle());
  if (owned) return { role: "owner" as const, agency: toAgency(owned) };
  const membership = unwrap(await supabase.from("agency_members").select("agency_id, joined_at").eq("user_id", userId).maybeSingle());
  if (!membership) return null;
  const row = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS).eq("id", membership.agency_id).maybeSingle());
  return row ? { role: "host" as const, agency: toAgency(row), joinedAt: membership.joined_at } : null;
}

export async function fetchAgencyHosts(agencyId: string, days: number) {
  return unwrap(await supabase.rpc("agency_member_stats", { _agency_id: agencyId, _days: days })) ?? [];
}

export async function fetchAgencyRequests(agencyId: string) {
  return (
    unwrap(
      await supabase
        .from("agency_requests")
        .select("user_id, created_at, requester:profiles!agency_requests_user_id_fkey(display_name, avatar_url, public_id)")
        .eq("agency_id", agencyId)
        .order("created_at")
        .order("user_id")
        .limit(100),
    ) ?? []
  );
}

export async function fetchMyAgencyRequests(userId: string) {
  return (unwrap(await supabase.from("agency_requests").select("agency_id").eq("user_id", userId)) ?? []).map((r) => r.agency_id);
}

export async function fetchAgencyExit(userId: string) {
  return unwrap(await supabase.from("agency_exits").select("left_at").eq("user_id", userId).maybeSingle())?.left_at ?? null;
}

export async function requestAgency(userId: string, agencyId: string) {
  unwrap(await supabase.from("agency_requests").insert({ agency_id: agencyId, user_id: userId }));
}

export async function removeAgencyRequest(userId: string, agencyId: string) {
  unwrap(await supabase.from("agency_requests").delete().eq("agency_id", agencyId).eq("user_id", userId));
}

export async function acceptAgencyHost(userId: string, agencyId: string) {
  unwrap(await supabase.from("agency_members").insert({ agency_id: agencyId, user_id: userId }));
}

/** A host leaving, or the owner removing one. */
export async function removeAgencyHost(userId: string) {
  unwrap(await supabase.from("agency_members").delete().eq("user_id", userId));
}

export async function updateAgency(userId: string, agencyId: string, values: { name: string; announcement: string; logo: File | null }) {
  let logo_url: string | undefined;
  if (values.logo) {
    const path = await uploadProfileImage(userId, values.logo);
    const signed = await supabase.storage.from(PROFILE_BUCKET).createSignedUrl(path, AVATAR_LINK_SECONDS);
    if (signed.error) throw new Error(signed.error.message);
    logo_url = signed.data.signedUrl;
  }
  unwrap(
    await supabase
      .from("agencies")
      .update({ name: values.name.trim(), announcement: values.announcement.trim(), ...(logo_url ? { logo_url } : {}) })
      .eq("id", agencyId),
  );
}

/** Manager only. */
export async function activateAgency(publicId: number, name: string) {
  return unwrap(await supabase.rpc("admin_activate_agency", { _public_id: publicId, _name: name }));
}

export async function setAgencyStatus(agencyId: string, status: "approved" | "rejected") {
  unwrap(await supabase.from("agencies").update({ status }).eq("id", agencyId));
}

export async function deleteAgency(agencyId: string) {
  unwrap(await supabase.from("agencies").delete().eq("id", agencyId));
}

/* ---- Recharge agents ---- */

export async function fetchAgent(_userId: string) {
  try {
    const snapshot = unwrap(await (supabase as any).rpc("get_my_recharge_agent_snapshot"));
    const agent = snapshot?.agent;
    if (!agent) return null;
    return {
      id: agent.id,
      contact: agent.contact_phone ?? "",
      active: agent.status === "active" && agent.can_recharge === true,
      balance: Number(agent.available_coins ?? 0),
      transactions: snapshot.transactions ?? [],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("وكيل الشحن غير مفعل") || message.includes("لا يوجد وكيل شحن")) return null;
    throw error;
  }
}

export async function fetchAllAgents() {
  const rows =
    unwrap(
      await (supabase as any)
        .from("recharge_agents")
        .select("user_id,agent_number,display_name,contact_phone,status,visible_in_wallet,can_recharge,available_coins,commission_percent,commission_balance_coins,profile:profiles!recharge_agents_user_id_fkey(display_name,avatar_url,public_id)")
        .order("created_at")
        .order("user_id")
        .limit(100),
    ) ?? [];
  return rows.map((r) => ({ ...r, active: r.status === "active", contact: r.contact_phone ?? "", balance: Number(r.available_coins ?? 0) }));
}

export async function fetchAgentTransfers(_userId: string) {
  const snapshot = unwrap(await (supabase as any).rpc("get_my_recharge_agent_snapshot"));
  return snapshot?.transactions ?? [];
}

export async function findAccount(publicId: number) {
  return unwrap(await supabase.from("profiles").select("id, display_name, avatar_url, public_id").eq("public_id", publicId).maybeSingle());
}

export async function agentTransfer(publicId: number, coins: number) {
  return unwrap(await (supabase as any).rpc("agent_recharge_user", { p_target_uid: String(publicId), p_coins: coins }));
}

export async function updateAgentContact(_userId: string, contact: string) {
  return unwrap(await (supabase as any).rpc("update_my_recharge_agent_contact", { p_contact_phone: contact.trim() }));
}

export async function setAgent(publicId: number, active: boolean) {
  return unwrap(await supabase.rpc("admin_set_agent", { _public_id: publicId, _active: active }));
}

export async function fundAgent(agentId: string, coins: number) {
  unwrap(await supabase.rpc("admin_fund_agent", { _user_id: agentId, _coins: coins }));
}

/* ---- Private messages and friends ---- */

export const MAX_MESSAGE = 500;

export async function fetchConversations() {
  return unwrap(await supabase.rpc("my_conversations")) ?? [];
}

export async function fetchUnreadCount(userId: string) {
  return count(await supabase.from("direct_messages").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null));
}

export async function fetchChat(userId: string, otherId: string) {
  const rows =
    unwrap(
      await supabase
        .from("direct_messages")
        .select("id, sender_id, body, created_at")
        .or(`and(sender_id.eq.${userId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${userId})`)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(100),
    ) ?? [];
  return rows.reverse();
}

export async function sendMessage(userId: string, otherId: string, body: string) {
  unwrap(await supabase.from("direct_messages").insert({ sender_id: userId, recipient_id: otherId, body: body.trim() }));
}

export async function markRead(userId: string, otherId: string) {
  unwrap(await supabase.from("direct_messages").update({ read_at: new Date().toISOString() }).eq("recipient_id", userId).eq("sender_id", otherId).is("read_at", null));
}

export async function fetchFriends() {
  return unwrap(await supabase.rpc("my_friends")) ?? [];
}

/** The latest accounts that started following this one. */
export async function fetchFans(userId: string) {
  return (
    unwrap(
      await supabase
        .from("user_follows")
        .select("follower_id, created_at, fan:profiles!user_follows_follower_id_fkey(display_name, avatar_url, public_id)")
        .eq("followed_id", userId)
        .order("created_at", { ascending: false })
        .order("follower_id")
        .limit(30),
    ) ?? []
  );
}

/* ---- Events ---- */

export async function fetchEvents() {
  return unwrap(await supabase.from("events").select("id, title, art, starts_on, ends_on").order("starts_on", { ascending: false }).order("id").limit(30)) ?? [];
}

export async function addEvent(values: { title: string; art: string; starts_on: string; ends_on: string }) {
  unwrap(await supabase.from("events").insert(values));
}

export async function deleteEvent(id: string) {
  unwrap(await supabase.from("events").delete().eq("id", id));
}
