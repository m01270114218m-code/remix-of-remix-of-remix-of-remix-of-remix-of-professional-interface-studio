import { supabase } from "@/integrations/supabase/client";
import { formatEgp, priceForCoins } from "@/lib/wallet-catalog";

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
  myRecharges: (userId: string) => ["recharges", userId] as const,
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
  myRechargeAgency: (userId: string) => ["my-recharge-agency", userId] as const,
  rechargeAgencyAgents: (agencyId: string) => ["recharge-agency-agents", agencyId] as const,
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
  // Profile links can contain the auth UUID, numeric UID, public ID, or username.
  const profileSelect = "*";
  const value = userId.trim();
  if (!value) return null;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const lookup = async (column: string, candidate: string | number) =>
    unwrap(await supabase.from("profiles").select(profileSelect).eq(column, candidate).limit(1).maybeSingle());
  if (uuid.test(value)) {
    const byId = await lookup("id", value);
    if (byId) return byId;
  }
  const numericId = value.match(/^(?:uid\s*[:#-]?\s*)?(\d+)$/i)?.[1];
  if (numericId && Number.isSafeInteger(Number(numericId))) {
    // UID and public ID are independent indexed lookups; run them together
    // instead of making the profile wait for two network round trips.
    const [byUid, byPublicId] = await Promise.all([
      lookup("uid", Number(numericId)),
      lookup("public_id", numericId),
    ]);
    if (byUid) return byUid;
    if (byPublicId) return byPublicId;
  }
  // Preserve the existing lookup priority while avoiding serial network waits.
  const matches = await Promise.all(
    ["public_id", "username", "display_name", "name", "id"].map((column) => lookup(column, value)),
  );
  return matches.find((row) => !!row) ?? null;
}
export type ProfileLevelExperience = {
  wealth_xp?: number | string;
  wealth_level?: number | string;
  charm_xp?: number | string;
  activity_xp?: number | string;
  game_xp?: number | string;
  wealth_config?: { xp_per_level?: number | string; max_level?: number };
  game_config?: { xp_per_level?: number | string; max_level?: number };
};

/** Public progression values used by every account surface; the database exposes only level totals. */
export async function fetchProfileLevelExperience(userId: string): Promise<ProfileLevelExperience | null> {
  if (!userId) return null;
  const { data, error } = await (supabase as any).rpc("get_profile_level_experience", { p_user_id: userId });
  if (error) throw error;
  return (data ?? null) as ProfileLevelExperience | null;
}

export type LevelEntranceType = "wealth" | "charm" | "active" | "game";
export type LevelEntranceInfo = { type: LevelEntranceType | null; level: number; assetName: string | null; levels: Record<LevelEntranceType, number> };
const LEVEL_ENTRANCE_KEYS: LevelEntranceType[] = ["wealth", "charm", "active", "game"];
const LEVEL_ENTRANCE_TABS: Record<LevelEntranceType, number> = { wealth: 0, charm: 1, active: 2, game: 3 };

/** Current category levels and the account's selected original Zaffa entrance strip. */
export async function fetchLevelEntrance(userId: string): Promise<LevelEntranceInfo> {
  if (!userId) return { type: null, level: 1, assetName: null, levels: { wealth: 1, charm: 1, active: 1, game: 1 } };
  const [profile, experience] = await Promise.all([
    supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle(),
    fetchProfileLevelExperience(userId),
  ]);
  if (profile.error) throw new Error(profile.error.message);
  const metadata = profile.data?.metadata && typeof profile.data.metadata === "object"
    ? profile.data.metadata as Record<string, unknown> : {};
  const rawType = metadata.level_entrance_type;
  const type = LEVEL_ENTRANCE_KEYS.includes(rawType as LevelEntranceType) ? rawType as LevelEntranceType : null;
  const wealthStep = Math.max(1, Number(experience?.wealth_config?.xp_per_level ?? 1_500_000));
  const gameStep = Math.max(1, Number(experience?.game_config?.xp_per_level ?? 1_500_000));
  const maxLevel = Math.max(1, Number(experience?.wealth_config?.max_level ?? experience?.game_config?.max_level ?? 100));
  const rawLevels: Record<LevelEntranceType, number> = {
    wealth: Number(experience?.wealth_level) || Math.floor(Math.max(0, Number(experience?.wealth_xp ?? 0)) / wealthStep) + 1,
    charm: Math.floor(Math.max(0, Number(experience?.charm_xp ?? 0)) / 1_500_000) + 1,
    active: Math.floor(Math.max(0, Number(experience?.activity_xp ?? 0)) / 1_500_000) + 1,
    game: Math.floor(Math.max(0, Number(experience?.game_xp ?? 0)) / gameStep) + 1,
  };
  const levels = Object.fromEntries(LEVEL_ENTRANCE_KEYS.map((key) => [key, Math.max(1, Math.min(maxLevel, Math.floor(rawLevels[key]) || 1))])) as Record<LevelEntranceType, number>;
  const level = type ? levels[type] : 1;
  const tier = level >= 100 ? 10 : Math.max(0, Math.floor((level - 1) / 10));
  return { type, level, assetName: type ? `anim-${LEVEL_ENTRANCE_TABS[type]}-${tier}.svga` : null, levels };
}

/** Save the chosen strip on the authenticated user's profile; profile RLS enforces ownership. */
export async function saveLevelEntrance(userId: string, type: LevelEntranceType) {
  if (!LEVEL_ENTRANCE_KEYS.includes(type)) throw new Error("نوع شريط الدخول غير صالح");
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user || auth.user.id !== userId) throw new Error("يجب تسجيل الدخول إلى الحساب نفسه");
  const current = unwrap(await supabase.from("profiles").select("metadata").eq("id", userId).maybeSingle());
  if (!current) throw new Error("تعذر العثور على الحساب");
  const metadata = current.metadata && typeof current.metadata === "object" ? current.metadata as Record<string, unknown> : {};
  const updated = await supabase.from("profiles").update({
    metadata: { ...metadata, level_entrance_type: type },
  }).eq("id", userId).select("id").maybeSingle();
  if (updated.error || !updated.data) throw new Error(updated.error?.message || "تعذر حفظ شريط الدخول");
  return type;
}

export async function fetchProfileLiveRoom(userId: string) {
  const { data, error } = await supabase.rpc("get_profile_live_room", { p_user_id: userId });
  if (error) throw error;
  const live = Array.isArray(data) ? data[0] ?? null : data ?? null;
  if (!live?.room_id) return null;
  const room = unwrap(await supabase.from("rooms").select("id,name").eq("id", live.room_id).maybeSingle());
  return room ? { ...live, room_name: room.name } : live;
}

export async function fetchMyRoom(userId: string) {
  return unwrap(await supabase.from("rooms").select("id, name, room_uid, cover_url, cover").eq("owner_id", userId).maybeSingle());
}

export async function createRoom(userId: string, name: string, notice = "", coverFile?: File | null) {
  if (coverFile && !coverFile.type.startsWith("image/")) throw new Error("اختر ملف صورة صالحًا");
  // Use the server-verified Supabase identity for the owner_id RLS check.
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("انتهت جلسة الدخول. سجّل الدخول ثم حاول إنشاء الغرفة مرة أخرى.");
  const authenticatedUserId = authData.user.id;
  if (userId && userId !== authenticatedUserId) {
    throw new Error("جلسة الحساب تغيّرت. حدّث الصفحة ثم حاول مرة أخرى.");
  }
  // The database derives owner_id from auth.uid() inside a narrowly scoped RPC.
  // This avoids client-supplied ownership values being rejected by rooms RLS.
  const { data: created, error: createError } = await supabase.rpc("create_room_for_current_user", {
    p_name: name,
    p_notice: notice,
  });
  if (createError) throw createError;
  const room = (Array.isArray(created) ? created[0] : created) as { id: string; name: string } | null;
  if (!room?.id) throw new Error("تعذر تأكيد إنشاء الغرفة");
  if (!coverFile) return room;
  const extension = coverFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "img";
  const path = `room-covers/${room.id}/${authenticatedUserId}/${crypto.randomUUID()}.${extension}`;
  const storage = supabase.storage.from("sada-app-assets");
  const uploaded = await storage.upload(path, coverFile, { contentType: coverFile.type, cacheControl: "3600", upsert: false });
  if (uploaded.error) {
    await supabase.from("rooms").delete().eq("id", room.id).eq("owner_id", authenticatedUserId);
    throw new Error(uploaded.error.message);
  }
  const { data } = storage.getPublicUrl(path);
  const saved = await supabase.from("rooms")
    .update({ cover: data.publicUrl, cover_url: data.publicUrl, updated_at: new Date().toISOString() })
    .eq("id", room.id).eq("owner_id", authenticatedUserId).select("id").maybeSingle();
  if (saved.error || !saved.data) {
    await storage.remove([path]);
    await supabase.from("rooms").delete().eq("id", room.id).eq("owner_id", authenticatedUserId);
    throw new Error(saved.error?.message || "تعذر حفظ صورة الغرفة");
  }
  return room;
}

export async function fetchRooms() {
  const rows = unwrap(
    await supabase
      .from("rooms")
      .select("id, room_uid, name, owner_id, cover_url, cover, room_type, country, status")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .order("id")
      .limit(1000),
  ) ?? [];
  const roomIds = rows.map((room) => room.id);
  const ownerIds = [...new Set(rows.map((room) => room.owner_id).filter(Boolean))];
  const [profiles, memberships] = await Promise.all([
    ownerIds.length
      ? supabase.from("profiles").select("id, display_name, name, avatar_url, avatar, country").in("id", ownerIds)
      : Promise.resolve({ data: [], error: null }),
    roomIds.length
      ? supabase.from("room_members").select("room_id,user_id,last_seen_at").in("room_id", roomIds)
          .gt("last_seen_at", new Date(Date.now() - 2 * 60_000).toISOString())
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (profiles.error) throw new Error(profiles.error.message);
  if (memberships.error) throw new Error(memberships.error.message);
  const byId = new Map((profiles.data ?? []).map((profile) => [profile.id, profile]));
  const counts = new Map<string, Set<string>>();
  for (const member of memberships.data ?? []) {
    if (!member.user_id) continue;
    const set = counts.get(member.room_id) ?? new Set<string>();
    set.add(member.user_id);
    counts.set(member.room_id, set);
  }
  return rows.map((room) => {
    const owner = byId.get(room.owner_id);
    return {
      ...room,
      active_count: counts.get(room.id)?.size ?? 0,
      owner: owner ? { display_name: owner.display_name ?? owner.name, avatar_url: owner.avatar_url ?? owner.avatar, country: owner.country ?? null } : null,
    };
  });
}

/** Rooms this account has visited, retained after leaving the live room membership. */
export async function fetchRecentRooms(userId: string) {
  const db = supabase as any;
  const rows = unwrap(await db
    .from("room_visit_history")
    .select("room_id,last_visited_at,visit_count,room:rooms!room_visit_history_room_id_fkey(id,name,title,cover_url,cover,status)")
    .eq("user_id", userId)
    .order("last_visited_at", { ascending: false })
    .limit(8)) ?? [];
  return rows.flatMap((row) => row.room ? [{
    id: row.room.id,
    name: row.room.name ?? row.room.title ?? "غرفة صوتية",
    cover: row.room.cover_url ?? row.room.cover ?? null,
    lastVisitedAt: row.last_visited_at,
    visitCount: row.visit_count,
    status: row.room.status ?? null,
  }] : []);
}

export async function fetchFollowing(userId: string) {
  return unwrap(
    await supabase
      .from("room_follows")
      .select("room_id, created_at, room:rooms!room_follows_room_id_fkey(id, name, title, cover_url, cover, status, owner:profiles!rooms_owner_id_fkey(display_name, name))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
  );
}

/** Rooms followed by this account, normalized for profile cards. */
export async function fetchFollowingRooms(userId: string) {
  const rows = await fetchFollowing(userId);
  return rows.flatMap((row) => row.room ? [{
    id: row.room.id,
    name: row.room.name ?? row.room.title ?? "غرفة صوتية",
    cover: row.room.cover_url ?? row.room.cover ?? null,
    ownerName: row.room.owner?.display_name ?? row.room.owner?.name ?? "مستخدم",
    followedAt: row.created_at,
    status: row.room.status ?? null,
  }] : []);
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
    const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, 24 * 60 * 60);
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

export async function updateProfile(userId: string, values: { display_name?: string; bio?: string; gender?: Gender; birthday?: string }) {
  unwrap(await supabase.from("profiles").update(values).eq("id", userId));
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
    60 * 60 * 24,
  );
  if (signed.error) throw new Error(signed.error.message);
  const urls = new Map(signed.data.flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
  return rows.flatMap((r) => {
    const url = urls.get(r.path);
    return url ? [{ slot: r.slot, path: r.path, url }] : [];
  });
}

export async function setProfilePhoto(userId: string, slot: number, file: File, previousPath: string | null) {
  if (!PROFILE_PHOTO_SLOTS.includes(slot as (typeof PROFILE_PHOTO_SLOTS)[number])) {
    throw new Error("موضع الصورة غير صالح");
  }
  if (!file.type.startsWith("image/")) throw new Error("اختر ملف صورة صالحًا");
  const path = await uploadProfileImage(userId, file);
  try {
    // Avoid relying on a composite ON CONFLICT constraint that may be absent
    // in existing installations. Update the existing slot, otherwise insert it.
    const existing = unwrap(await supabase.from("profile_photos")
      .select("slot")
      .eq("user_id", userId)
      .eq("slot", slot)
      .limit(1)
      .maybeSingle());
    if (existing) {
      unwrap(await supabase.from("profile_photos")
        .update({ path })
        .eq("user_id", userId)
        .eq("slot", slot));
    } else {
      unwrap(await supabase.from("profile_photos").insert({ user_id: userId, slot, path }));
    }
  } catch (error) {
    await supabase.storage.from(PROFILE_BUCKET).remove([path]);
    throw error;
  }
  if (previousPath && previousPath !== path) {
    const removed = await supabase.storage.from(PROFILE_BUCKET).remove([previousPath]);
    if (removed.error) console.warn("Old profile photo cleanup failed:", removed.error.message);
  }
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
  const rows = unwrap(await supabase.from("blocked_users").select("blocked_user_id").eq("user_id", userId).limit(1000)) ?? [];
  return rows.map((r) => r.blocked_user_id);
}

export async function fetchBlocked(userId: string) {
  return (
    unwrap(
      await supabase
        .from("blocked_users")
        .select("blocked_id:blocked_user_id, blocked:profiles!blocked_users_blocked_user_id_fkey(display_name, avatar_url, public_id, uid)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("blocked_user_id")
        .limit(200),
    ) ?? []
  );
}

export async function isBlocked(userId: string, otherId: string) {
  return count(await supabase.from("blocked_users").select("blocked_user_id", { count: "exact", head: true }).eq("user_id", userId).eq("blocked_user_id", otherId)) > 0;
}

export async function blockUser(userId: string, otherId: string) {
  if (!canBlock(userId, otherId)) throw new Error("cannot block this account");
  unwrap(await supabase.from("blocked_users").upsert(
    { user_id: userId, blocked_user_id: otherId },
    { onConflict: "user_id,blocked_user_id", ignoreDuplicates: true },
  ));
}

export async function unblockUser(userId: string, otherId: string) {
  unwrap(await supabase.from("blocked_users").delete().eq("user_id", userId).eq("blocked_user_id", otherId));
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
export type RankBoardType = "charisma" | "gifts" | "luck";
export type RankEntry = { id: string; name: string; avatar: string | null; publicId: string | null; score: number; country?: string | null };

/** Weekly boards use the device's local Monday 00:00 boundary and naturally roll over every week. */
function currentRankingWeekStart(now = new Date()): string {
  const start = new Date(now);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

async function fetchWeeklyCharismaTotals(weekStart: string): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  for (let from = 0; ; from += 1000) {
    const rows = unwrap(await (supabase as any).from("gift_reward_ledger")
      .select("receiver_id,points,created_at")
      .is("reversed_at", null)
      .gte("created_at", weekStart)
      .order("created_at", { ascending: true })
      .range(from, from + 999)) ?? [];
    for (const row of rows) {
      const id = row.receiver_id;
      const points = Math.max(0, Number(row.points ?? 0));
      if (id && points > 0) totals.set(id, (totals.get(id) ?? 0) + points);
    }
    if (rows.length < 1000) break;
  }
  return totals;
}

async function fetchGiftEventTotals(
  column: "sender_id" | "receiver_id",
  weekStart: string,
  luckyOnly = false,
): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    let query = (supabase as any).from("room_gift_events")
      .select("sender_id,receiver_id,total_price,lucky_win,is_refunded,created_at")
      .eq("is_refunded", false)
      .gte("created_at", weekStart)
      .order("created_at", { ascending: true })
      .range(from, from + pageSize - 1);
    if (luckyOnly) query = query.gt("lucky_win", 0);
    const rows = unwrap(await query) ?? [];
    for (const row of rows) {
      const id = row[column];
      const value = luckyOnly ? Number(row.lucky_win ?? 0) : Number(row.total_price ?? 0);
      if (id && value > 0) totals.set(id, (totals.get(id) ?? 0) + value);
    }
    if (rows.length < pageSize) break;
  }
  return totals;
}

export async function fetchRankBoard(type: RankBoardType): Promise<RankEntry[]> {
  const weekStart = currentRankingWeekStart();
  const totals = type === "charisma"
    ? await fetchWeeklyCharismaTotals(weekStart)
    : type === "gifts"
      ? await fetchGiftEventTotals("sender_id", weekStart)
      : await fetchGiftEventTotals("sender_id", weekStart, true);

  if (type === "luck") {
    for (const table of ["roulette_win_events", "farm_wheel_win_events"] as const) {
      for (let from = 0; ; from += 1000) {
        const rows = unwrap(await (supabase as any).from(table)
          .select("user_id,payout,created_at")
          .gt("payout", 0)
          .gte("created_at", weekStart)
          .order("created_at", { ascending: true })
          .range(from, from + 999)) ?? [];
        for (const row of rows) {
          if (row.user_id) totals.set(row.user_id, (totals.get(row.user_id) ?? 0) + Math.max(0, Number(row.payout ?? 0)));
        }
        if (rows.length < 1000) break;
      }
    }
  }

  const top = [...totals.entries()].filter(([, score]) => score > 0)
    .sort((x, y) => y[1] - x[1]).slice(0, RANK_LIMIT);
  if (!top.length) return [];
  const profiles = unwrap(await supabase.from("profiles")
    .select("id,display_name,name,avatar_url,avatar,public_id,uid,country")
    .in("id", top.map(([id]) => id))) ?? [];
  const byId = new Map(profiles.map((row) => [row.id, row]));
  return top.flatMap(([id, score]) => {
    const row = byId.get(id);
    return row ? [{
      id, name: row.display_name ?? row.name ?? "مستخدم",
      avatar: row.avatar_url ?? row.avatar ?? null, publicId: row.public_id ?? String(row.uid ?? ""),
      score, country: row.country ?? null,
    }] : [];
  });
}

export async function fetchCharismaRanking(country?: string) {
  const rows = await fetchRankBoard("charisma");
  return country ? rows.filter((row) => row.country === country) : rows;
}

/* ---- Manager: moderation, bans, all suggestions ---- */

/** Whether the account is a manager; the database enforces it on every manager action. */
export async function fetchIsAdmin(userId: string) {
  return count(await supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("role", "admin")) > 0;
}

/** Only a manager can ban, and never their own account. */
export function canBan(isAdmin: boolean, adminId: string | null, otherId: string): boolean {
  return isAdmin && !!adminId && adminId !== otherId;
}

/** Readable for the account itself and for managers. */
export async function fetchIsBanned(userId: string) {
  const row = unwrap(await supabase.from("profiles").select("banned").eq("id", userId).maybeSingle());
  return row?.banned === true;
}

export async function banUser(_adminId: string, userId: string, reason: string, durationMinutes: number | null, message: string) {
  const db = supabase as any;
  unwrap(await db.rpc("admin_set_user_ban", {
    p_user_id: userId,
    p_banned: true,
    p_reason: reason,
    p_duration_minutes: durationMinutes,
    p_message: message,
  }));
}

export async function unbanUser(userId: string) {
  const db = supabase as any;
  unwrap(await db.rpc("admin_set_user_ban", {
    p_user_id: userId,
    p_banned: false,
    p_reason: "فك الحظر من لوحة الإدارة",
    p_duration_minutes: null,
    p_message: "",
  }));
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
  // Gift and game RPCs debit profiles.coins; read the same account balance everywhere.
  const row = unwrap(await supabase.from("profiles").select("coins").eq("id", userId).maybeSingle());
  return row?.coins ?? 0;
}

/** Diamond balance follows the same profile row synchronized by the wallet triggers. */
/** Total value of non-refunded room gifts sent by this account, used for wealth progression. */
export async function fetchSentGiftWealth(userId: string): Promise<number> {
  if (!userId) return 0;
  let total = 0;
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const rows = unwrap(await (supabase as any).from("room_gift_events")
      .select("total_price")
      .eq("sender_id", userId)
      .eq("is_refunded", false)
      .order("created_at", { ascending: true })
      .range(from, from + pageSize - 1)) ?? [];
    for (const row of rows) total += Math.max(0, Number(row.total_price ?? 0));
    if (rows.length < pageSize) break;
  }
  return total;
}


/** Owned catalog assets used as real account badges and inventory entries. */
export type UserCatalogItem = {
  id: string;
  catalogId: string;
  kind: string;
  name: string;
  quantity: number;
  equipped: boolean;
  expiresAt: string | null;
  createdAt: string | null;
  url: string | null;
  mimeType: string;
};

async function fetchUserCatalogItems(userId: string, kinds: string[]): Promise<UserCatalogItem[]> {
  if (!userId || !kinds.length) return [];
  const db = supabase as any;
  const owned = unwrap(await db.from("user_items")
    .select("id,catalog_id,expires_at,created_at,quantity,equipped")
    .eq("user_id", userId)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("created_at", { ascending: false })
    .limit(250)) ?? [];
  const ids = [...new Set(owned.map((row: any) => row.catalog_id).filter(Boolean))];
  if (!ids.length) return [];
  const catalogQuery = db.from("app_catalog")
    .select("id,kind,name,asset_id,metadata,in_store,enabled,publish_until")
    .in("id", ids)
    .in("kind", kinds);
  if (kinds.length === 1 && kinds[0] === "badge") {
    // Only show admin-granted badges that are currently published and not sold in the store.
    catalogQuery.eq("in_store", false).eq("enabled", true)
      .or(`publish_until.is.null,publish_until.gt.${new Date().toISOString()}`);
  }
  const catalog = unwrap(await catalogQuery) ?? [];
  const assetIds = [...new Set(catalog.map((row: any) => row.asset_id).filter(Boolean))];
  // Owned inventory must keep rendering its assigned original asset even if an admin
  // later disables that asset in the public catalog.
  const assetsResult = assetIds.length
    ? await db.from("app_assets").select("id,storage_path,path,mime_type,mime,section,is_active").in("id", assetIds)
    : { data: [], error: null };
  const allAssets = unwrap(assetsResult) ?? [];
  const assets = kinds.length === 1 && kinds[0] === "badge"
    ? allAssets.filter((asset: any) => asset.is_active === true && ["badge", "badges"].includes(String(asset.section ?? "").toLowerCase()))
    : allAssets;
  const validAssets = assets.filter((asset: any) => !!(asset.storage_path ?? asset.path));
  const metadataPath = (item: any) => {
    const meta = item?.metadata && typeof item.metadata === "object" ? item.metadata : {};
    return meta.storage_path ?? meta.storagePath ?? meta.asset_path ?? meta.assetPath ?? meta.path ?? null;
  };
  const paths = [...new Set([
    ...validAssets.map((asset: any) => asset.storage_path ?? asset.path),
    ...catalog.map((item: any) => metadataPath(item)),
  ].filter(Boolean))] as string[];
  const signed = paths.length
    ? (unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)) ?? [])
    : [];
  const urlByPath = new Map(signed.filter((row: any) => !!row.signedUrl).map((row: any) => [row.path, row.signedUrl]));
  // A failed item in a batch must not suppress the remaining valid owned artwork.
  const missingPaths = paths.filter((path) => !urlByPath.has(path));
  if (missingPaths.length) {
    const fallbackUrls = await Promise.all(missingPaths.map(async (path) => {
      const result = await supabase.storage.from("app-assets").createSignedUrl(path, 3600);
      return result.error || !result.data?.signedUrl ? null : [path, result.data.signedUrl] as const;
    }));
    for (const entry of fallbackUrls) if (entry) urlByPath.set(entry[0], entry[1]);
  }
  const catalogById = new Map(catalog.map((row: any) => [row.id, row]));
  const assetById = new Map(validAssets.map((row: any) => [row.id, row]));
  return owned.flatMap((ownedRow: any) => {
    const item: any = catalogById.get(ownedRow.catalog_id);
    if (!item) return [];
    const asset: any = item.asset_id ? assetById.get(item.asset_id) : null;
    const meta = item.metadata && typeof item.metadata === "object" ? item.metadata : {};
    const assetPath = asset?.storage_path ?? asset?.path ?? metadataPath(item);
    const directUrl = meta.asset_url ?? meta.assetUrl ?? meta.image_url ?? meta.imageUrl ?? meta.url ?? null;
    const url = assetPath ? urlByPath.get(assetPath) ?? null : (typeof directUrl === "string" ? directUrl : null);
    return [{
      id: ownedRow.id,
      catalogId: item.id,
      kind: item.kind,
      name: item.name,
      quantity: Number(ownedRow.quantity ?? 1),
      equipped: ownedRow.equipped === true,
      expiresAt: ownedRow.expires_at ?? null,
      createdAt: ownedRow.created_at ?? null,
      url,
      mimeType: asset?.mime_type ?? asset?.mime ?? "",
    }];
  });
}

/** Earned badges granted to this exact authenticated account. */
export async function fetchUserBadges(userId: string): Promise<UserCatalogItem[]> {
  return fetchUserCatalogItems(userId, ["badge"]);
}

/** The user's actual owned tools and cosmetic items, not the public store catalog. */
export async function fetchMyTools(userId: string): Promise<UserCatalogItem[]> {
  return fetchUserCatalogItems(userId, ["frame", "entry", "bubble", "sid", "seat", "badge", "vip"]);
}

/** Account-scoped rewards recorded by the gift reward ledger and host task claims. */
export async function fetchMyRewardRecords(userId: string) {
  if (!userId) return { gifts: [], claims: [] };
  const db = supabase as any;
  const [gifts, claims] = await Promise.all([
    db.from("gift_reward_ledger")
      .select("id,gift_name,quantity,points,reward_percent,category,created_at,gift_asset_id,catalog_id")
      .eq("receiver_id", userId)
      .is("reversed_at", null)
      .order("created_at", { ascending: false })
      .limit(100),
    db.from("host_reward_claims")
      .select("id,claim_type,reward_points,reward_coins,reward_cash,currency_code,status,admin_note,created_at,decided_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const giftRows = unwrap(gifts) ?? [];
  const claimRows = unwrap(claims) ?? [];
  const catalogIds = [...new Set(giftRows.map((row: any) => row.catalog_id).filter(Boolean))];
  const catalog = catalogIds.length
    ? unwrap(await db.from("app_catalog").select("id,asset_id").in("id", catalogIds)) ?? []
    : [];
  const assetIds = [...new Set([
    ...giftRows.map((row: any) => row.gift_asset_id),
    ...catalog.map((row: any) => row.asset_id),
  ].filter(Boolean))];
  const assets = assetIds.length
    ? unwrap(await db.from("app_assets").select("id,storage_path,path,mime_type,mime").in("id", assetIds)) ?? []
    : [];
  const paths = [...new Set(assets.map((asset: any) => asset.storage_path ?? asset.path).filter(Boolean))] as string[];
  const signed = paths.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)) ?? []
    : [];
  const urlByPath = new Map(signed.filter((file: any) => !!file.signedUrl).map((file: any) => [file.path, file.signedUrl]));
  const missingPaths = paths.filter((path) => !urlByPath.has(path));
  if (missingPaths.length) {
    const fallbackUrls = await Promise.all(missingPaths.map(async (path) => {
      const result = await supabase.storage.from("app-assets").createSignedUrl(path, 3600);
      return result.error || !result.data?.signedUrl ? null : [path, result.data.signedUrl] as const;
    }));
    for (const entry of fallbackUrls) if (entry) urlByPath.set(entry[0], entry[1]);
  }
  const catalogAssetById = new Map(catalog.map((row: any) => [row.id, row.asset_id]));
  const assetById = new Map(assets.map((asset: any) => [asset.id, asset]));
  const resolvedAssetId = (row: any) => row.gift_asset_id ?? catalogAssetById.get(row.catalog_id) ?? null;
  return {
    gifts: giftRows.map((row: any) => {
      const assetId = resolvedAssetId(row);
      const asset: any = assetId ? assetById.get(assetId) : null;
      const path = asset?.storage_path ?? asset?.path;
      return {
        ...row,
        assetUrl: path ? urlByPath.get(path) ?? null : null,
        assetMimeType: asset?.mime_type ?? asset?.mime ?? "",
      };
    }),
    claims: claimRows,
  };
}

/** Real personal roulette and farm-wheel rounds, read through each table's own-user RLS. */
export async function fetchMyGameRecords(userId: string) {
  if (!userId) return { roulette: [], farm: [] };
  const db = supabase as any;
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [bets, farm] = await Promise.all([
    db.from("roulette_bets")
      .select("id,round_id,selection,amount,payout,status,created_at,settled_at")
      .eq("user_id", userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(100),
    db.from("farm_wheel_rounds")
      .select("id,bets,outcome,staked,payout,created_at")
      .eq("user_id", userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  const rouletteRows = unwrap(bets) ?? [];
  const farmRows = unwrap(farm) ?? [];
  const roundIds = [...new Set(rouletteRows.map((row: any) => row.round_id).filter(Boolean))];
  const rounds = roundIds.length
    ? (unwrap(await db.from("roulette_rounds").select("id,round_no,outcome,status,settled_at").in("id", roundIds)) ?? [])
    : [];
  const roundById = new Map(rounds.map((row: any) => [row.id, row]));
  return {
    roulette: rouletteRows.map((row: any) => ({ ...row, round: roundById.get(row.round_id) ?? null })),
    farm: farmRows,
  };
}

/** Today's verified account activity used to mark only tasks proven by database events. */
export async function fetchTaskProgress(userId: string) {
  if (!userId) return { following: 0, checkedInToday: false, giftsSent: 0, roomSeconds: 0, micSeconds: 0, coinsSpent: 0, rechargeCount: 0, rechargeCoins: 0 };
  const db = supabase as any;
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const dayIso = dayStart.toISOString();
  const dayKey = dayIso.slice(0, 10);
  const [profile, follows, gifts, sessions, activity, spends, recharges] = await Promise.all([
    db.from("profiles").select("daily_at").eq("id", userId).maybeSingle(),
    db.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", userId),
    db.from("room_gift_events").select("id", { count: "exact", head: true }).eq("sender_id", userId).eq("is_refunded", false).gte("created_at", dayIso),
    db.from("host_activity_sessions").select("duration_seconds").eq("user_id", userId).eq("verified", true).gte("started_at", dayIso).limit(500),
    db.from("host_activity_days").select("total_mic_seconds").eq("user_id", userId).eq("activity_date", dayKey).maybeSingle(),
    db.from("wallet_transactions").select("amount").eq("user_id", userId).eq("currency", "coins").lt("amount", 0).gte("created_at", dayIso).limit(1000),
    db.from("recharge_requests").select("coins").eq("user_id", userId).eq("status", "approved").gte("created_at", dayIso).limit(100),
  ]);
  if (follows.error) throw follows.error;
  if (gifts.error) throw gifts.error;
  const profileRow = unwrap(profile);
  const followCount = Number(follows.count ?? 0);
  const giftCount = Number(gifts.count ?? 0);
  const sessionRows = unwrap(sessions) ?? [];
  const spendRows = unwrap(spends) ?? [];
  const rechargeRows = unwrap(recharges) ?? [];
  return {
    following: followCount,
    checkedInToday: !!profileRow?.daily_at && !dailyAvailable(profileRow.daily_at, Date.now()),
    giftsSent: giftCount,
    roomSeconds: sessionRows.reduce((sum: number, row: any) => sum + Math.max(0, Number(row.duration_seconds ?? 0)), 0),
    micSeconds: Math.max(0, Number(unwrap(activity)?.total_mic_seconds ?? 0)),
    coinsSpent: spendRows.reduce((sum: number, row: any) => sum + Math.abs(Math.min(0, Number(row.amount ?? 0))), 0),
    rechargeCount: rechargeRows.length,
    rechargeCoins: rechargeRows.reduce((sum: number, row: any) => sum + Math.max(0, Number(row.coins ?? 0)), 0),
  };
}

export async function fetchDiamondBalance(userId: string) {
  const row = unwrap(await supabase.from("profiles").select("diamonds").eq("id", userId).maybeSingle());
  return Number(row?.diamonds ?? 0);
}

/** Atomic server-side exchange; the database validates the session and available diamonds. */
export async function exchangeDiamondsForCoins(coins: number) {
  return unwrap(await (supabase as any).rpc("exchange_diamonds_for_coins", { p_coins: coins }));
}

/** Real diamond ledger entries written by the exchange RPC. */
export async function fetchMyDiamondTransactions(userId: string) {
  return unwrap(await (supabase as any).from("wallet_transactions")
    .select("id,transaction_type,amount,currency,created_at,metadata")
    .eq("user_id", userId)
    .eq("currency", "diamonds")
    .order("created_at", { ascending: false })
    .limit(100)) ?? [];
}

/** Sends a recharge request for the manager to approve or reject; one may wait at a time. */
export async function requestRecharge(userId: string, coins: number) {
  const priceEgp = priceForCoins(coins);
  if (!userId) throw new Error("سجّل الدخول أولًا لإرسال طلب الشحن");
  if (!priceEgp) throw new Error("باقة الشحن غير صالحة، اختر إحدى الباقات المعروضة");
  const res = await supabase.from("recharge_requests").insert({
    user_id: userId,
    coins,
    price: formatEgp(priceEgp),
    currency_code: "EGP",
    price_local: priceEgp,
  });
  if (res.error) {
    if (res.error.code === "23505") throw new Error("pending");
    if (res.error.code === "42501") throw new Error("لا توجد صلاحية لإرسال طلب الشحن لهذا الحساب");
    throw new Error(res.error.message || "تعذّر حفظ طلب الشحن");
  }
}

export async function fetchMyRecharges(userId: string) {
  return (
    unwrap(
      await supabase
        .from("recharge_requests")
        .select("id, coins, status, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(50),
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

export type StoreCatalogKind = "frame" | "entry" | "bubble" | "sid" | "seat" | "badge" | "vip";
export type StoreCatalogItem = {
  id: string;
  kind: StoreCatalogKind;
  name: string;
  price: number;
  durationDays: number;
  image: string;
  mimeType: string;
};

/** Load every enabled item explicitly marked for the store and resolve its Supabase asset URL. */
export async function fetchStoreCatalog(): Promise<StoreCatalogItem[]> {
  let catalogQuery = supabase.from("app_catalog")
    .select("id,kind,name,price,duration_days,asset_id,position,rank");
  // Only items currently published to the public store are eligible for display
  // in either the store or bag. Upload-only and unpublished catalog rows stay hidden.
  catalogQuery = catalogQuery
    .eq("enabled", true)
    .eq("in_store", true)
    .not("asset_id", "is", null)
    .or(`publish_until.is.null,publish_until.gt.${new Date().toISOString()}`);
  const rows = unwrap(await catalogQuery
    .in("kind", ["frame", "entry", "entry_bar", "bubble", "sid", "seat", "badge", "vip"])
    .order("position", { ascending: true })
    .order("rank", { ascending: true })
    .order("name", { ascending: true })
    .limit(1000)) ?? [];
  const assetIds = [...new Set(rows.map((row) => row.asset_id).filter((id): id is string => !!id))];
  const assets = assetIds.length
    ? (unwrap(await supabase.from("app_assets")
        .select("id,storage_path,mime_type,is_active")
        .in("id", assetIds)
        .eq("is_active", true)) ?? [])
    : [];
  const paths = [...new Set(assets.map((asset) => asset.storage_path).filter(Boolean))];
  const signed = paths.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)) ?? []
    : [];
  const urlByPath = new Map(signed.flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  return rows.flatMap((row) => {
    const asset = row.asset_id ? assetById.get(row.asset_id) : null;
    const path = asset?.storage_path ?? "";
    const image = path ? (urlByPath.get(path) ?? "") : "";
    // A catalog row without a published, active asset is not a displayable store/bag item.
    if (!asset || !image) return [];
    const extension = path.split(".").pop()?.toLowerCase() ?? "";
    const fallbackMime: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", svga: "application/x-svga" };
    const storedMime = asset.mime_type?.toLowerCase() ?? "";
    const mimeType = !storedMime || storedMime === "application/octet-stream" ? (fallbackMime[extension] || storedMime) : storedMime;
    return [{
      id: row.id,
      kind: row.kind as StoreCatalogKind,
      name: row.name,
      price: Number(row.price ?? 0),
      durationDays: Number(row.duration_days ?? 0),
      image,
      mimeType,
    }];
  });
}



/** Resolve the catalog entries actually owned by this user, including private/unpublished direct grants. */
export async function fetchBagCatalog(userId: string): Promise<StoreCatalogItem[]> {
  if (!userId) return [];
  const owned = unwrap(await supabase.from("user_items")
    .select("catalog_id")
    .eq("user_id", userId)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("created_at", { ascending: false })
    .limit(200)) ?? [];
  const ids = [...new Set(owned.map((item) => item.catalog_id).filter((id): id is string => !!id))];
  if (!ids.length) return [];
  const rows = unwrap(await supabase.from("app_catalog")
    .select("id,kind,name,price,duration_days,asset_id,position,rank")
    .in("id", ids)
    .eq("enabled", true)
    .not("asset_id", "is", null)) ?? [];
  const assetIds = [...new Set(rows.map((row) => row.asset_id).filter((id): id is string => !!id))];
  const assets = assetIds.length
    ? unwrap(await supabase.from("app_assets").select("id,storage_path,mime_type,is_active").in("id", assetIds).eq("is_active", true)) ?? []
    : [];
  const paths = [...new Set(assets.map((asset) => asset.storage_path).filter(Boolean))];
  const signed = paths.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)) ?? []
    : [];
  const urlByPath = new Map(signed.flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  return rows.flatMap((row) => {
    const asset = row.asset_id ? assetById.get(row.asset_id) : null;
    const image = asset?.storage_path ? urlByPath.get(asset.storage_path) ?? "" : "";
    if (!asset || !image) return [];
    const extension = asset.storage_path.split(".").pop()?.toLowerCase() ?? "";
    const fallbackMime: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", svga: "application/x-svga" };
    const storedMime = asset.mime_type?.toLowerCase() ?? "";
    const mimeType = !storedMime || storedMime === "application/octet-stream" ? fallbackMime[extension] || storedMime : storedMime;
    return [{ id: row.id, kind: row.kind as StoreCatalogKind, name: row.name, price: Number(row.price ?? 0), durationDays: Number(row.duration_days ?? 0), image, mimeType }];
  });
}

/** Purchases a real app_catalog UUID; price, VIP discount and wallet deduction are enforced atomically in Postgres. */
export async function buyStoreItem(catalogId: string) {
  return unwrap(await supabase.rpc("purchase_catalog_item_with_vip_discount", { p_catalog_id: catalogId }));
}

/** Items the account bought that have not ended yet. */
export async function fetchBag(userId: string) {
  return (
    unwrap(
      await supabase
        .from("user_items")
        .select("id, catalog_id, expires_at, equipped, created_at")
        .eq("user_id", userId)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order("created_at", { ascending: false })
        .order("catalog_id")
        .limit(200),
    ) ?? []
  );
}

/** The account's running VIP membership, or null when it has none or it ended. */
/** Equip or remove a cosmetic owned by the signed-in account. The database validates ownership and expiry. */
export async function setCatalogItemEquipped(userItemId: string, equipped: boolean) {
  return unwrap(await supabase.rpc("set_catalog_item_equipped", {
    p_user_item_id: userItemId,
    p_equipped: equipped,
  }));
}

/** Original VIP title artwork from the original VIP package, not the generic emblem. */
/** Original VIP badge artwork used only on the signed-in user's own profile card. */
export async function fetchVipBadgeAsset(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 10) return null;
  const key = `vip-package/vip${level}/badge.webp`;
  const asset = unwrap(await (supabase as any).from("app_assets")
    .select("id,storage_path,mime_type")
    .eq("asset_key", key)
    .eq("is_active", true)
    .maybeSingle());
  if (!asset?.storage_path) return null;
  const signed = await supabase.storage.from("app-assets").createSignedUrl(asset.storage_path, 3600);
  if (signed.error || !signed.data?.signedUrl) return null;
  return { id: asset.id, url: signed.data.signedUrl, mimeType: asset.mime_type ?? "image/webp" };
}

export async function fetchVipTitleAsset(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 10) return null;
  const key = `vip-package/vip${level}/title.webp`;
  const asset = unwrap(await (supabase as any).from("app_assets")
    .select("id,storage_path,mime_type")
    .eq("asset_key", key)
    .eq("is_active", true)
    .maybeSingle());
  if (!asset?.storage_path) return null;
  const signed = await supabase.storage.from("app-assets").createSignedUrl(asset.storage_path, 3600);
  if (signed.error || !signed.data?.signedUrl) return null;
  return { id: asset.id, url: signed.data.signedUrl, mimeType: asset.mime_type ?? "image/webp" };
}

export async function fetchVip(userId: string) {
  const now = new Date().toISOString();
  const [membership, profile] = await Promise.all([
    supabase.from("user_vip").select("level, expires_at").eq("user_id", userId).gt("expires_at", now).maybeSingle(),
    supabase.from("profiles").select("vip, vip_until").eq("id", userId).gt("vip_until", now).maybeSingle(),
  ]);
  if (membership.error) throw new Error(membership.error.message);
  if (profile.error) throw new Error(profile.error.message);
  // The active profile entitlement is authoritative: room privileges read profiles.vip/vip_until.
  const level = Number(profile.data?.vip ?? membership.data?.level ?? 0);
  if (level <= 0) return null;
  const expiries = [membership.data?.expires_at, profile.data?.vip_until].filter((value): value is string => !!value);
  expiries.sort();
  return { level, expires_at: expiries[expiries.length - 1] ?? null };
}

export async function fetchVipTierConfig(level: number) {
  const row = unwrap(await supabase.from("app_settings").select("value").eq("key", "vip_tiers").maybeSingle());
  const root = row?.value as Record<string, unknown> | null;
  const tiers = root?.tiers as Record<string, Record<string, unknown>> | undefined;
  const tier = tiers?.[String(level)] ?? {};
  const configuredPrice = Number(tier.price_coins);
  const configuredDays = Number(tier.duration_days);
  return {
    price: Number.isFinite(configuredPrice) && configuredPrice > 0 ? configuredPrice : null,
    durationDays: Number.isFinite(configuredDays) && configuredDays > 0 ? Math.min(3650, configuredDays) : 30,
  };
}

export async function buyVip(level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 6) throw new Error("مستوى VIP غير متاح للشراء حاليًا");
  return unwrap(await supabase.rpc("purchase_vip", { p_level: level }));
}

/** The picture frame an account wears: its newest running frame from the store, or null. */
export type ProfileCatalogAsset = { id: string; name: string; url: string; mimeType: string; kind: "frame" | "entry" | "bubble"; createdAt?: string };

async function fetchEquippedCatalogAssets(userId: string, kind: "frame" | "entry" | "bubble", limit: number) {
  if (!userId) return [] as ProfileCatalogAsset[];
  const catalog = unwrap(await supabase.from("app_catalog")
    .select("id,name,kind,asset_id")
    .eq("kind", kind)
    .eq("enabled", true)
    .not("asset_id", "is", null)) ?? [];
  const catalogIds = catalog.map((item) => item.id);
  if (!catalogIds.length) return [] as ProfileCatalogAsset[];

  const owned = unwrap(await supabase.from("user_items")
    .select("catalog_id,expires_at,created_at")
    .eq("user_id", userId)
    .eq("equipped", true)
    .in("catalog_id", catalogIds)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
    .order("created_at", { ascending: false })
    .limit(limit)) ?? [];
  const ids = [...new Set(owned.map((item) => item.catalog_id).filter((id): id is string => !!id))];
  if (!ids.length) return [] as ProfileCatalogAsset[];

  const equippedCatalog = catalog.filter((item) => ids.includes(item.id));
  const assetIds = [...new Set(equippedCatalog.map((item) => item.asset_id).filter((id): id is string => !!id))];
  if (!assetIds.length) return [] as ProfileCatalogAsset[];

  const assets = unwrap(await supabase.from("app_assets")
    .select("id,storage_path,path,mime_type,mime")
    .in("id", assetIds)
    .eq("is_active", true)) ?? [];
  const validAssets = assets.filter((asset) => asset.storage_path ?? asset.path);
  const paths = validAssets.map((asset) => asset.storage_path ?? asset.path).filter((path): path is string => !!path);
  const signed = paths.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600))
    : [];
  const assetById = new Map(validAssets.map((asset) => [asset.id, asset]));
  const urlByPath = new Map((signed ?? []).map((item) => [item.path, item.signedUrl]));
  const catalogById = new Map(equippedCatalog.map((item) => [item.id, item]));
  return ids.flatMap((id) => {
    const item = catalogById.get(id);
    const asset = item?.asset_id ? assetById.get(item.asset_id) : null;
    const assetPath = asset?.storage_path ?? asset?.path ?? null;
    const url = assetPath ? urlByPath.get(assetPath) : null;
    const ownedItem = owned.find((row) => row.catalog_id === id);
    return item && asset && url ? [{
      id: item.id,
      name: item.name,
      url,
      mimeType: asset.mime_type ?? asset.mime ?? "",
      kind,
      createdAt: ownedItem?.created_at,
    }] : [];
  });
}

export async function fetchFrame(userId: string) {
  const frames = await fetchEquippedCatalogAssets(userId, "frame", 20);
  return frames[0] ?? null;
}

/** Equipped entrance assets, resolved from the same catalog the admin panel manages. */
export type RoomEmojiAsset = { id: string; name: string; url: string; mimeType: string };

/** Active room emoji stickers uploaded through the admin asset library. */
export async function fetchRoomEmojis(): Promise<RoomEmojiAsset[]> {
  const db = supabase as any;
  const rows = unwrap(await db.from("app_assets")
    .select("id,name,title,storage_path,mime_type,sort_order")
    .eq("section", "emoji")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })) ?? [];
  const usable = rows.filter((row: any) => row.storage_path && String(row.mime_type ?? "").startsWith("image/"));
  if (!usable.length) return [];
  const signed = await supabase.storage.from("app-assets").createSignedUrls(
    usable.map((row: any) => row.storage_path), 60 * 60,
  );
  if (signed.error) throw signed.error;
  return usable.flatMap((row: any) => {
    const item = signed.data?.find((entry: any) => entry.path === row.storage_path);
    return item?.signedUrl ? [{
      id: row.id,
      name: row.title ?? row.name ?? "إيموجي",
      url: item.signedUrl,
      mimeType: row.mime_type ?? "image/webp",
    }] : [];
  });
}

/** The equipped entrance strip shown alongside the account name across the app. */
export async function fetchEntryBar(userId: string) {
  const bars = await fetchEquippedCatalogAssets(userId, "entry_bar", 20);
  return bars[0] ?? null;
}

export async function fetchEntries(userId: string) {
  // A profile shows the equipped entrance card only. Entrance strips are room
  // effects and must never be rendered as profile-owned entrance cards.
  return (await fetchEquippedCatalogAssets(userId, "entry", 20))
    .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
    .slice(0, 20);
}

/** Active chat-bubble skin selected from the bag. */
export async function fetchBubble(userId: string) {
  const bubbles = await fetchEquippedCatalogAssets(userId, "bubble", 1);
  return bubbles[0] ?? null;
}

/* ---- Daily sign-in ---- */

export const DAILY_WAIT_MS = 24 * 60 * 60 * 1000;

/** The daily sign-in opens again 24 hours after the last one. */
export function dailyAvailable(lastAt: string | null, now: number): boolean {
  return !lastAt || now - new Date(lastAt).getTime() >= DAILY_WAIT_MS;
}

/** The account's last daily sign-in and its day in the 7-day run, or null before the first one. */
export async function fetchDaily(userId: string) {
  const profile = unwrap(await supabase.from("profiles").select("daily_at,daily_day").eq("id", userId).maybeSingle());
  return profile ? { last_at: profile.daily_at as string | null, day: Number(profile.daily_day ?? 0) } : null;
}

/** Claims the server-configured daily reward; the RPC updates the account and ledger atomically. */
export async function dailyCheckIn() {
  return unwrap(await supabase.rpc("claim_daily_reward"));
}

/* ---- Following other accounts ---- */

/** A signed-in account can follow any account except itself. */
export function canFollow(userId: string | null, otherId: string): boolean {
  return !!userId && userId !== otherId;
}

/** How many accounts this account follows. */
export async function fetchUserFollowingCount(userId: string) {
  return count(await supabase.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", userId));
}

/** How many accounts follow this account. */
export async function fetchUserFollowersCount(userId: string) {
  return count(await supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", userId));
}

export async function fetchIsFollowing(userId: string, otherId: string) {
  return count(await supabase.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", userId).eq("following_id", otherId)) > 0;
}

export async function followUser(userId: string, otherId: string) {
  unwrap(await supabase.from("follows").upsert({ follower_id: userId, following_id: otherId }, { onConflict: "follower_id,following_id", ignoreDuplicates: true }));
}

export async function unfollowUser(userId: string, otherId: string) {
  unwrap(await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", otherId));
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
  // Keep client validation aligned with create_family_with_owner in PostgreSQL.
  return n >= 2 && n <= FAMILY_NAME_MAX && b >= 1 && b <= FAMILY_BADGE_MAX;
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
    await supabase.from("family_members")
      .select("family_id, family:families!family_members_family_id_fkey(id, name, badge, logo_url)")
      .eq("user_id", userId)
      .maybeSingle(),
  );
  if (!row?.family_id) return null;

  // Read the canonical family row directly so the badge is never lost in an
  // incomplete embedded relationship payload.
  const family = unwrap(
    await supabase.from("families").select("id, name, badge, logo_url")
      .eq("id", row.family_id).maybeSingle(),
  );
  const embedded = Array.isArray(row.family) ? row.family[0] : row.family;
  return family ?? embedded ?? null;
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
  const name = values.name.trim();
  const badge = values.badge.trim();
  if (!canCreateFamily(name, badge)) throw new Error("اكتب اسم العائلة والملصق ضمن الحدود المسموحة");
  if (values.logo && !values.logo.type.startsWith("image/")) throw new Error("شعار العائلة يجب أن يكون صورة");
  if (values.logo && values.logo.size > 5 * 1024 * 1024) throw new Error("حجم شعار العائلة يجب ألا يتجاوز 5 ميجابايت");

  let uploadedPath: string | null = null;
  try {
    let logo_url: string | null = null;
    if (values.logo) {
      uploadedPath = await uploadProfileImage(userId, values.logo);
      const signed = await supabase.storage.from(PROFILE_BUCKET).createSignedUrl(uploadedPath, AVATAR_LINK_SECONDS);
      if (signed.error) throw new Error(signed.error.message);
      logo_url = signed.data.signedUrl;
    }

    const { data: auth } = await supabase.auth.getUser();
    if (auth.user?.id !== userId) throw new Error("جلسة الحساب غير متطابقة، سجّل الدخول مجددًا");

    const row = unwrap(await supabase.rpc("create_family_with_owner", {
      p_name: name,
      p_badge: badge,
      p_approval_required: values.approvalRequired,
      p_logo_url: logo_url,
    }));
    if (!row) throw new Error("لم يتم إرجاع معرّف العائلة بعد الإنشاء");
    return row as string;
  } catch (error) {
    if (uploadedPath) {
      const cleanup = await supabase.storage.from(PROFILE_BUCKET).remove([uploadedPath]);
      if (cleanup.error) console.warn("Family logo cleanup failed", cleanup.error.message);
    }
    throw error;
  }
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

// Map the current agency schema and public numeric profile UID to the room UI shape.
const AGENCY_FIELDS = "id, owner_id, name, announcement:slogan, description, manager_name, join_requirements, status, public_id:agency_code, logo_url:image_path, cover_url:cover_path, monthly_target_points, commission_percent, max_hosts, contact_phone, contact_url, agency_hosts(count), owner:profiles!agencies_owner_id_fkey(display_name, public_id:uid)";

async function toAgency(row: any) {
  const signAssetPath = async (value: unknown) => {
    const path = String(value ?? "");
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path;
    const signed = await supabase.storage.from("app-assets").createSignedUrl(path, AVATAR_LINK_SECONDS);
    return signed.error ? null : signed.data?.signedUrl ?? null;
  };
  const [logo_url, cover_url] = await Promise.all([
    signAssetPath(row.logo_url),
    signAssetPath(row.cover_url),
  ]);
  return { ...row, logo_url, cover_url, public_id: row.public_id || row.owner?.public_id || row.id, hosts: row.agency_hosts?.[0]?.count ?? 0 };
}

export async function fetchAgencies() {
  const rows = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS).in("status", ["active", "approved"]).order("agency_code", { nullsFirst: false }).limit(100)) ?? [];
  return Promise.all(rows.map(toAgency));
}

export type Agency = Awaited<ReturnType<typeof fetchAgencies>>[number];

export async function findAgency(publicId: string) {
  const value = publicId.trim();
  if (!value) return null;
  const query = supabase.from("agencies").select(AGENCY_FIELDS).in("status", ["active", "approved"]);
  let row: any = null;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    row = unwrap(await query.eq("id", value).maybeSingle());
  } else {
    row = unwrap(await query.eq("agency_code", value).maybeSingle());
    if (!row && /^\d{1,20}$/.test(value)) {
      const profile = unwrap(await supabase.from("profiles").select("id").eq("uid", Number(value)).maybeSingle());
      if (profile) row = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS).eq("owner_id", profile.id).in("status", ["active", "approved"]).maybeSingle());
    }
  }
  return row ? toAgency(row) : null;
}

/** The approved agency owned by this account, or the agency where it is an active host. */
export async function fetchMyAgency(userId: string) {
  // Keep an existing owner/host relationship visible while an agency is under review.
  const owned = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS)
    .eq("owner_id", userId).in("status", ["active", "approved"])
    .order("created_at", { ascending: false }).limit(1).maybeSingle());
  if (owned) return { role: "owner" as const, agency: await toAgency(owned) };
  const membership = unwrap(await supabase.from("agency_members")
    .select("agency_id, joined_at, role").eq("user_id", userId).eq("role", "host")
    .order("joined_at", { ascending: false }).limit(1).maybeSingle());
  if (!membership) return null;
  const row = unwrap(await supabase.from("agencies").select(AGENCY_FIELDS)
    .eq("id", membership.agency_id).in("status", ["active", "approved"]).maybeSingle());
  return row ? { role: "host" as const, agency: await toAgency(row), joinedAt: membership.joined_at } : null;
}

export async function fetchAgencyHosts(agencyId: string, _days: number) {
  const rows = unwrap(await supabase.from("agency_members")
    .select("user_id,joined_at,profile:profiles!agency_members_user_id_fkey(display_name,name,avatar_url,avatar,uid,gift_received_points,mic_seconds,is_online)")
    .eq("agency_id", agencyId).eq("role", "host").order("joined_at", { ascending: false }).limit(100)) ?? [];
  return rows.map((row: any) => ({
    user_id: row.user_id,
    joined_at: row.joined_at,
    display_name: row.profile?.display_name ?? row.profile?.name ?? "مستخدم",
    avatar_url: row.profile?.avatar_url ?? row.profile?.avatar ?? null,
    public_id: row.profile?.uid ?? "—",
    gift_received_points: Number(row.profile?.gift_received_points ?? 0),
    mic_seconds: Number(row.profile?.mic_seconds ?? 0),
    is_online: row.profile?.is_online === true,
  }));
}

export async function fetchAgencyRequests(agencyId: string) {
  return unwrap(await supabase.from("agency_join_requests")
    .select("id,user_id,created_at,requester:profiles!agency_join_requests_user_id_fkey(display_name,avatar_url,public_id:uid)")
    .eq("agency_id", agencyId).eq("status", "pending")
    .order("created_at").order("user_id").limit(100)) ?? [];
}

export async function fetchMyAgencyRequests(userId: string) {
  return (unwrap(await supabase.from("agency_join_requests").select("agency_id").eq("user_id", userId).eq("status", "pending")) ?? []).map((row) => row.agency_id);
}

// The current schema does not keep a separate agency-exit cooldown table.
export async function fetchAgencyExit(_userId: string) {
  return null;
}

export async function requestAgency(_userId: string, agencyId: string) {
  unwrap(await supabase.rpc("request_host_agency_join", { p_agency_id: agencyId }));
}

export async function removeAgencyRequest(userId: string, agencyId: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user?.id === userId) {
    unwrap(await supabase.from("agency_join_requests").update({ status: "cancelled", reviewed_at: new Date().toISOString() })
      .eq("agency_id", agencyId).eq("user_id", userId).eq("status", "pending"));
    return;
  }
  const request = unwrap(await supabase.from("agency_join_requests").select("id").eq("agency_id", agencyId).eq("user_id", userId).eq("status", "pending").maybeSingle());
  if (!request?.id) return;
  unwrap(await supabase.rpc("respond_host_agency_join_request", { p_request_id: request.id, p_status: "rejected" }));
}

export async function acceptAgencyHost(userId: string, agencyId: string) {
  const request = unwrap(await supabase.from("agency_join_requests").select("id").eq("agency_id", agencyId).eq("user_id", userId).eq("status", "pending").maybeSingle());
  if (!request?.id) throw new Error("طلب الانضمام غير متاح");
  unwrap(await supabase.rpc("respond_host_agency_join_request", { p_request_id: request.id, p_status: "accepted" }));
}

/** Remove the host through a permission-checked, transactional database function. */
export async function removeAgencyHost(userId: string) {
  unwrap(await supabase.rpc("remove_agency_host", { p_user_id: userId }));
}

export async function updateAgency(userId: string, agencyId: string, values: { name: string; announcement: string; logo: File | null }) {
  const patch: Record<string, unknown> = {
    name: values.name.trim(),
    description: values.announcement.trim(),
    updated_at: new Date().toISOString(),
  };
  if (values.logo) {
    const blob = await shrinkImage(values.logo);
    const path = `agency/${userId}/${crypto.randomUUID()}.jpg`;
    const uploaded = await supabase.storage.from("app-assets").upload(path, blob, { contentType: "image/jpeg", cacheControl: "3600" });
    if (uploaded.error) throw new Error(uploaded.error.message);
    patch.image_path = path;
  }
  unwrap(await supabase.from("agencies").update(patch).eq("id", agencyId).eq("owner_id", userId));
}

/* ---- Recharge agents ---- */

export async function fetchMyRechargeAgency(userId: string) {
  const agencies = unwrap(await supabase.from("recharge_agencies")
    .select("id,owner_id,name,agency_code,status,commission_percent,commission_balance_coins,monthly_target_coins,max_agents,contact_phone,contact_url,logo_asset_id,created_at")
    .eq("owner_id", userId).eq("status", "active")
    .order("created_at", { ascending: false }).limit(20)) ?? [];
  if (!agencies.length) return null;

  // Some accounts have legacy duplicate agency rows. Prefer the active agency
  // that actually owns recharge agents instead of blindly showing the newest
  // empty draft row in the owner's dashboard.
  const ids = agencies.map((agency: any) => agency.id);
  const linked = unwrap(await supabase.from("recharge_agents").select("agency_id").in("agency_id", ids)) ?? [];
  const counts = new Map<string, number>();
  for (const agent of linked as Array<{ agency_id: string | null }>) {
    if (agent.agency_id) counts.set(agent.agency_id, (counts.get(agent.agency_id) ?? 0) + 1);
  }
  const selected = [...agencies].sort((a: any, b: any) => {
    const active = Number(b.status === "active") - Number(a.status === "active");
    if (active) return active;
    const members = (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0);
    if (members) return members;
    return Date.parse(b.created_at ?? "") - Date.parse(a.created_at ?? "");
  })[0] ?? null;
  if (!selected?.logo_asset_id) return selected ? { ...selected, logo_url: null } : null;
  const logoAsset = unwrap(await supabase.from("app_assets").select("storage_path").eq("id", selected.logo_asset_id).eq("is_active", true).maybeSingle());
  if (!logoAsset?.storage_path) return { ...selected, logo_url: null };
  const logo = await supabase.storage.from("app-assets").createSignedUrl(logoAsset.storage_path, 3600);
  return { ...selected, logo_url: logo.error ? null : logo.data?.signedUrl ?? null };
}

export async function fetchRechargeAgencyAgents(agencyId: string) {
  const rows = unwrap(await supabase.rpc("get_my_recharge_agency_agents", { p_agency_id: agencyId })) ?? [];
  return rows.map((row: any) => ({
    ...row,
    profile: row.profile_name || row.profile_avatar || row.profile_uid
      ? { display_name: row.profile_name, avatar_url: row.profile_avatar, public_id: row.profile_uid }
      : null,
  }));
}

export async function fetchAgent(userId: string) {
  const row = unwrap(await supabase.from("recharge_agents")
    .select("contact_phone,status,available_coins,visible_in_wallet,can_recharge")
    .eq("user_id", userId).maybeSingle());
  return row ? {
    contact: row.contact_phone,
    active: row.status === "active" && row.can_recharge,
    balance: row.available_coins ?? 0,
    visible_in_wallet: row.visible_in_wallet,
  } : null;
}

export async function fetchAllAgents() {
  const rows = unwrap(await supabase.from("recharge_agents")
    .select("id,user_id,agent_number,display_name,contact_phone,status,available_coins,commission_balance_coins,visible_in_wallet,can_recharge,profile:profiles!recharge_agents_user_id_fkey(display_name,avatar_url,uid)")
    .order("created_at").order("user_id").limit(100)) ?? [];
  return rows.map((r: any) => ({
    ...r,
    contact: r.contact_phone,
    active: r.status === "active" && r.can_recharge,
    balance: r.available_coins ?? 0,
    profile: r.profile ? { ...r.profile, public_id: r.profile.uid } : null,
  }));
}

export async function fetchAgentTransfers(userId: string) {
  const agent = unwrap(await supabase.from("recharge_agents").select("id").eq("user_id", userId).maybeSingle());
  if (!agent) return [];
  const rows = unwrap(await supabase.from("recharge_agent_transactions")
    .select("id,coins,created_at,reference_code,target_user_id,recipient:profiles!recharge_agent_transactions_target_user_id_fkey(display_name,uid)")
    .eq("agent_id", agent.id).order("created_at", { ascending: false }).limit(50)) ?? [];
  return rows.map((row: any) => ({
    ...row,
    recipient: row.recipient ? { ...row.recipient, public_id: row.recipient.uid } : null,
  }));
}

export async function findAccount(publicId: number) {
  // profiles.uid is the populated numeric ID; public_id is empty in this schema.
  return unwrap(await supabase.from("profiles").select("id, display_name, avatar_url, public_id:uid").eq("uid", publicId).maybeSingle());
}

export async function agentTransfer(publicId: number, coins: number) {
  if (!Number.isSafeInteger(publicId) || publicId <= 0) throw new Error("رقم ID غير صحيح");
  if (!Number.isSafeInteger(coins) || coins <= 0) throw new Error("كمية الشحن غير صحيحة");
  unwrap(await supabase.rpc("agent_recharge_user", { p_target_uid: String(publicId), p_coins: coins }));
}

export async function updateAgentContact(userId: string, contact: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user || auth.user.id !== userId) throw new Error("الجلسة لا تطابق حساب وكيل الشحن");
  unwrap(await supabase.rpc("update_my_recharge_agent_contact", { p_contact_phone: contact.trim() }));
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

export async function fetchUnreadCount(_userId: string) {
  const rows = unwrap(await supabase.rpc("my_conversations")) ?? [];
  return rows.reduce((total, row) => total + Number(row.unread ?? 0), 0);
}

export async function fetchChat(_userId: string, otherId: string) {
  const rows = unwrap(await (supabase as any).rpc("private_chat_messages", { p_other_user_id: otherId })) ?? [];
  return rows.reverse();
}

export async function sendMessage(userId: string, otherId: string, body: string) {
  const conversationId = unwrap(await (supabase as any).rpc("get_or_create_private_conversation", { p_other_user_id: otherId }));
  if (!conversationId) throw new Error("تعذّر فتح المحادثة");
  unwrap(await (supabase as any).from("private_messages").insert({
    conversation_id: conversationId,
    sender_id: userId,
    body: body.trim(),
    message_type: "text",
  }));
}

export async function markRead(_userId: string, otherId: string) {
  unwrap(await (supabase as any).rpc("mark_private_conversation_read", { p_other_user_id: otherId }));
}

export async function fetchFriends() {
  return unwrap(await supabase.rpc("my_friends")) ?? [];
}

/** The latest accounts that started following this one. */
export async function fetchFans(userId: string) {
  return (
    unwrap(
      await supabase
        .from("follows")
        .select("follower_id, created_at, fan:profiles!follows_follower_id_fkey(display_name, avatar_url, public_id)")
        .eq("followed_id", userId)
        .order("created_at", { ascending: false })
        .order("follower_id")
        .limit(30),
    ) ?? []
  );
}

/* ---- Events ---- */

export async function fetchEvents() {
  // The legacy public.events table is not part of this database. Published events
  // are the same app_catalog assets managed from the admin panel.
  const catalog = unwrap(await supabase.from("app_catalog")
    .select("id,name,description,link,asset_id,metadata,position,publish_until")
    .eq("kind", "event")
    .eq("enabled", true)
    .or(`publish_until.is.null,publish_until.gt.${new Date().toISOString()}`)
    .order("position", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(30)) ?? [];
  const assetIds = [...new Set(catalog.map((row) => row.asset_id).filter((id): id is string => !!id))];
  const assets = assetIds.length
    ? unwrap(await supabase.from("app_assets").select("id,storage_path,mime_type").in("id", assetIds).eq("is_active", true)) ?? []
    : [];
  const signed = assets.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(assets.map((asset) => asset.storage_path), 3600)) ?? []
    : [];
  const urls = new Map((signed ?? []).flatMap((item) => item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  return catalog.flatMap((row) => {
    const asset = row.asset_id ? assetById.get(row.asset_id) : null;
    const art = asset ? urls.get(asset.storage_path) : null;
    if (!art) return [];
    const metadata = row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? row.metadata as Record<string, unknown>
      : {};
    const catalogTitle = String(row.name ?? "").replace(/[\p{M}\u200f\u200e]/gu, "").replace(/\s+/g, " ").trim();
    const metadataTitle = String(metadata.title ?? metadata.event_name ?? metadata.name ?? "").replace(/[\p{M}\u200f\u200e]/gu, "").trim();
    const descriptionTitle = String(row.description ?? "").split(/\r?\n/, 1)[0].trim();
    const title = (catalogTitle || metadataTitle || descriptionTitle || "فعالية").slice(0, 90);
    return [{
      id: row.id,
      title,
      art,
      description: row.description ?? "",
      link: row.link ?? "",
      country: typeof metadata.country === "string" ? metadata.country : null,
      starts_on: "",
      ends_on: "",
    }];
  });
}

export type PublishedAgencyEvent = {
  id: string;
  title: string;
  description: string;
  art: string | null;
  startsAt: string;
  endsAt: string | null;
};

export type PublishedRechargeBanner = {
  id: string;
  art: string;
  clickUrl: string | null;
  startsAt: string | null;
  endsAt: string | null;
};

/** Active host events published by the admin panel, with their existing app-assets artwork. */
export async function fetchPublishedAgencyEvents(agencyId?: string): Promise<PublishedAgencyEvent[]> {
  const now = new Date().toISOString();
  let query = (supabase as any).from("host_events")
    .select("id,agency_id,title,description,starts_at,ends_at,cover_asset_id")
    .eq("is_active", true)
    .or("starts_at.is.null,starts_at.lte." + now)
    .or("ends_at.is.null,ends_at.gt." + now);
  if (agencyId) query = query.or("agency_id.is.null,agency_id.eq." + agencyId);
  const rows = unwrap(await query.order("starts_at", { ascending: true }).limit(30)) ?? [];
  const assetIds = [...new Set(rows.map((row: any) => row.cover_asset_id).filter((id: unknown): id is string => typeof id === "string" && !!id))];
  const assets = assetIds.length
    ? unwrap(await (supabase as any).from("app_assets").select("id,storage_path").in("id", assetIds).eq("is_active", true)) ?? []
    : [];
  const signed = assets.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(assets.map((asset: any) => asset.storage_path), 3600)) ?? []
    : [];
  const urls = new Map((signed ?? []).flatMap((item: any) => item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
  const assetById = new Map(assets.map((asset: any) => [asset.id, asset]));
  return rows.map((row: any) => {
    const asset = row.cover_asset_id ? assetById.get(row.cover_asset_id) : null;
    return {
      id: row.id,
      title: row.title,
      description: row.description ?? "",
      art: asset ? urls.get(asset.storage_path) ?? null : null,
      startsAt: row.starts_at,
      endsAt: row.ends_at ?? null,
    };
  });
}

/** Published global banners from the admin panel, shown in approved host-agency pages. */
export async function fetchPublishedAgencyBanners(): Promise<PublishedRechargeBanner[]> {
  const now = Date.now();
  const rows = (unwrap(await (supabase as any).from("recharge_banners")
    .select("id,image_asset_id,image_path,click_url,starts_at,ends_at,is_active")
    .eq("is_active", true)
    .is("agent_id", null)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(100)) ?? []).filter((row: any) =>
      (!row.starts_at || Date.parse(row.starts_at) <= now) &&
      (!row.ends_at || Date.parse(row.ends_at) > now)
    ).slice(0, 50);
  const assetIds = [...new Set(rows.map((row: any) => row.image_asset_id).filter((id: unknown): id is string => typeof id === "string" && !!id))];
  const assets = assetIds.length
    ? unwrap(await (supabase as any).from("app_assets").select("id,storage_path").in("id", assetIds).eq("is_active", true)) ?? []
    : [];
  const paths = [...new Set([
    ...assets.map((asset: any) => asset.storage_path),
    ...rows.map((row: any) => row.image_path).filter((path: unknown): path is string => typeof path === "string" && !!path),
  ])];
  const signed = paths.length
    ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)) ?? []
    : [];
  const urls = new Map((signed ?? []).flatMap((item: any) => item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
  const assetById = new Map(assets.map((asset: any) => [asset.id, asset]));
  return rows.flatMap((row: any) => {
    const path = row.image_asset_id ? assetById.get(row.image_asset_id)?.storage_path : row.image_path;
    const art = path ? urls.get(path) : null;
    return art ? [{ id: row.id, art, clickUrl: row.click_url || null, startsAt: row.starts_at || null, endsAt: row.ends_at || null }] : [];
  });
}

/** Active admin-published recharge banners for this agency's linked agents (plus global banners). */
export async function fetchRechargeAgencyBanners(agencyId: string): Promise<PublishedRechargeBanner[]> {
  const agents = unwrap(await supabase.from("recharge_agents").select("id").eq("agency_id", agencyId)) ?? [];
  const agentIds = agents.map((agent: any) => agent.id).filter(Boolean);
  let query = (supabase as any).from("recharge_banners")
    .select("id,agent_id,image_asset_id,image_path,click_url,starts_at,ends_at,is_active")
    .eq("is_active", true);
  query = agentIds.length
    ? query.or("agent_id.is.null,agent_id.in.(" + agentIds.join(",") + ")")
    : query.is("agent_id", null);
  const now = Date.now();
  const rows = (unwrap(await query.order("sort_order", { ascending: true }).order("created_at", { ascending: false }).limit(100)) ?? []).filter((row: any) =>
    (!row.starts_at || Date.parse(row.starts_at) <= now) && (!row.ends_at || Date.parse(row.ends_at) > now)
  ).slice(0, 50);
  const assetIds = [...new Set(rows.map((row: any) => row.image_asset_id).filter((id: unknown): id is string => typeof id === "string" && !!id))];
  const assets = assetIds.length
    ? unwrap(await (supabase as any).from("app_assets").select("id,storage_path").in("id", assetIds).eq("is_active", true)) ?? []
    : [];
  const paths = [...new Set([
    ...assets.map((asset: any) => asset.storage_path),
    ...rows.map((row: any) => row.image_path).filter((path: unknown): path is string => typeof path === "string" && !!path),
  ])];
  const signed = paths.length ? unwrap(await supabase.storage.from("app-assets").createSignedUrls(paths, 3600)) ?? [] : [];
  const urls = new Map((signed ?? []).flatMap((item: any) => item.signedUrl ? [[item.path, item.signedUrl] as const] : []));
  const assetById = new Map(assets.map((asset: any) => [asset.id, asset]));
  return rows.flatMap((row: any) => {
    const path = row.image_asset_id ? assetById.get(row.image_asset_id)?.storage_path : row.image_path;
    const art = path ? urls.get(path) : null;
    return art ? [{ id: row.id, art, clickUrl: row.click_url ?? null, startsAt: row.starts_at ?? null, endsAt: row.ends_at ?? null }] : [];
  });
}

export async function addEvent(values: { title: string; art: string; starts_on: string; ends_on: string }) {
  unwrap(await supabase.from("events").insert(values));
}

export async function deleteEvent(id: string) {
  unwrap(await supabase.from("events").delete().eq("id", id));
}
