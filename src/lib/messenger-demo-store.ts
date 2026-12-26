import { useSyncExternalStore } from "react";

export type Gender = "male" | "female";

export interface Person {
  id: string;
  /** Public numeric ID that other users search by. */
  uid: string;
  name: string;
  age: number;
  gender: Gender;
  flag?: string;
  hue: number;
  emoji: string;
  /** True while the person is active right now. */
  online: boolean;
  /** Shown when the person is not online, e.g. "منذ 12 دقيقة". */
  lastSeen?: string;
  /** Name of the voice room the person is currently in, if any. */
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
}

export const FRIEND_NOTE = "تهانينا على أنكما أصبحتما صديقين، استمرا في الدردشة!";

const initialState: ChatState = {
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
};

let state: ChatState = initialState;
let counter = 100;
const listeners = new Set<() => void>();

function setState(next: ChatState) {
  state = next;
  listeners.forEach((l) => l());
}

function nextId() {
  counter += 1;
  return `m${counter}`;
}

export function getChatState() {
  return state;
}

export function resetChatStore() {
  setState(initialState);
}

/** Following back a follow request moves the person to friends and opens a chat with them. */
export function acceptRequest(personId: string, time: string) {
  const person = state.requests.find((p) => p.id === personId);
  if (!person) return;
  setState({
    ...state,
    requests: state.requests.filter((p) => p.id !== personId),
    friends: [person, ...state.friends],
    chats: {
      ...state.chats,
      [personId]: [{ id: nextId(), from: "note", text: FRIEND_NOTE, time }],
    },
  });
}

/** Sends a message to a friend; blank messages, non-friends and blocked users are ignored. */
export function sendMessage(personId: string, text: string, time: string) {
  const trimmed = text.trim();
  if (!trimmed || !state.friends.some((p) => p.id === personId)) return;
  if (state.blocked.includes(personId)) return;
  const existing = state.chats[personId] ?? [];
  setState({
    ...state,
    chats: {
      ...state.chats,
      [personId]: [...existing, { id: nextId(), from: "me", text: trimmed, time }],
    },
  });
}

/** Blocking stops messages to that person until they are unblocked. */
export function blockUser(personId: string) {
  if (state.blocked.includes(personId)) return;
  setState({ ...state, blocked: [...state.blocked, personId] });
}

export function unblockUser(personId: string) {
  setState({ ...state, blocked: state.blocked.filter((id) => id !== personId) });
}

/** Search is by numeric ID only: names never match. An empty query returns everyone. */
export function searchFriendsById(friends: Person[], query: string) {
  const digits = query.replace(/\D/g, "");
  if (!query.trim()) return friends;
  if (!digits) return [];
  return friends.filter((f) => f.uid.includes(digits));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useChatStore() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  );
}

export function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
