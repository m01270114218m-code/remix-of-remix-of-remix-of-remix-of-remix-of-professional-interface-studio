// Pure rules of the voice room: who may sit where, when the mic may open, and how gifts are paid for.

export type Seat = {
  no: number;
  occupied: boolean;
  locked: boolean;
  hearts: number;
};

export type Room = {
  seats: Seat[];
  mySeat: number | null;
  micOn: boolean;
  coins: number;
};

export const SEAT_COUNT = 8;

/** The room starts with me on seat 1 and other people already sitting on `guestSeats`. */
export function createRoom(coins: number, guestSeats: number[] = []): Room {
  return {
    seats: Array.from({ length: SEAT_COUNT }, (_, i) => ({
      no: i + 1,
      occupied: i === 0 || guestSeats.includes(i + 1),
      locked: i === 5,
      hearts: 0,
    })),
    mySeat: 1,
    micOn: false,
    coins,
  };
}

const mapSeat = (room: Room, no: number, fn: (s: Seat) => Seat): Seat[] =>
  room.seats.map((s) => (s.no === no ? fn(s) : s));

/** Sit on (or move to) a seat. A locked, unknown or already taken seat is refused. */
export function takeSeat(room: Room, no: number): Room {
  const target = room.seats.find((s) => s.no === no);
  if (!target || target.locked || target.occupied || room.mySeat === no) return room;
  const seats = room.seats.map((s) => {
    if (s.no === room.mySeat) return { ...s, occupied: false };
    if (s.no === no) return { ...s, occupied: true };
    return s;
  });
  return { ...room, seats, mySeat: no };
}

/** Leaving the seat always closes the mic. */
export function leaveSeat(room: Room): Room {
  if (room.mySeat === null) return room;
  return {
    ...room,
    seats: mapSeat(room, room.mySeat, (s) => ({ ...s, occupied: false })),
    mySeat: null,
    micOn: false,
  };
}

/**
 * Change how many seats the room has. Seats that stay keep their people, locks and hearts;
 * anyone on a removed seat leaves the mic, and if that is me the mic closes.
 */
export function setSeatCount(room: Room, count: number): Room {
  if (!Number.isInteger(count) || count < 1 || count === room.seats.length) return room;
  const seats = Array.from(
    { length: count },
    (_, i) => room.seats[i] ?? { no: i + 1, occupied: false, locked: false, hearts: 0 },
  );
  const stillSeated = room.mySeat !== null && room.mySeat <= count;
  return { ...room, seats, mySeat: stillSeated ? room.mySeat : null, micOn: stillSeated && room.micOn };
}

/** The room level is the number of level targets (ascending gift totals) the room's hearts have reached. */
export function roomLevel(hearts: number, targets: number[]): number {
  return targets.filter((need) => hearts >= need).length;
}

/** Lock or unlock an empty seat. An occupied seat cannot be locked. */
export function toggleLock(room: Room, no: number): Room {
  const target = room.seats.find((s) => s.no === no);
  if (!target || target.occupied) return room;
  return { ...room, seats: mapSeat(room, no, (s) => ({ ...s, locked: !s.locked })) };
}

/** The mic can only be open while sitting on a seat. */
export function setMic(room: Room, on: boolean): Room {
  return { ...room, micOn: on && room.mySeat !== null };
}

export type GiftResult = { room: Room; ok: boolean };

/** A gift costs price × quantity, is refused without enough coins, and adds its cost to the seat's hearts. */
export function sendGift(room: Room, seatNo: number, price: number, quantity: number): GiftResult {
  return sendGiftToMany(room, [seatNo], price, quantity);
}

/**
 * One gift to several seats: every seat gets price × quantity hearts and the sender pays that for each seat.
 * Refused as a whole when no seat is chosen, a chosen seat is empty, or the coins do not cover everyone.
 */
export function sendGiftToMany(room: Room, seatNos: number[], price: number, quantity: number): GiftResult {
  const targets = [...new Set(seatNos)];
  const each = price * quantity;
  const cost = each * targets.length;
  const allSeated = targets.every((no) => room.seats.some((s) => s.no === no && s.occupied));
  if (targets.length === 0 || !allSeated || quantity < 1 || price < 0 || cost > room.coins) {
    return { room, ok: false };
  }
  return {
    ok: true,
    room: {
      ...room,
      coins: room.coins - cost,
      seats: room.seats.map((s) => (targets.includes(s.no) ? { ...s, hearts: s.hearts + each } : s)),
    },
  };
}

export type PurchaseResult = { room: Room; ok: boolean };

/** A purchase takes its price from the coin balance and is refused when the balance is too low. */
export function buy(room: Room, price: number): PurchaseResult {
  if (price < 0 || price > room.coins) return { room, ok: false };
  return { ok: true, room: { ...room, coins: room.coins - price } };
}

export function resetHearts(room: Room): Room {
  return { ...room, seats: room.seats.map((s) => ({ ...s, hearts: 0 })) };
}

export const totalHearts = (room: Room): number => room.seats.reduce((n, s) => n + s.hearts, 0);

/** Splits a list into pages of `size` items: a full page pushes the next items onto a new page. */
export function toPages<T>(items: readonly T[], size: number): T[][] {
  if (size < 1) return [];
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
}

/** How far a gift count has climbed: the number of thresholds it has reached (0 = the plain strip). */
export function giftTier(total: number, thresholds: readonly number[]): number {
  return thresholds.filter((t) => total >= t).length;
}

/** A gift is announced in every room once everything sent in one go costs at least `min` coins. */
export function isLuxuryGift(price: number, quantity: number, recipients: number, min: number): boolean {
  return price * quantity * recipients >= min;
}

/** The daily ranking: people on a seat ordered by the hearts they received, most first; ties keep seat order. */
export function ranking(room: Room): Seat[] {
  return room.seats.filter((s) => s.occupied).sort((a, b) => b.hearts - a.hearts || a.no - b.no);
}

/** A room password is exactly four digits. */
export const isValidPassword = (password: string): boolean => /^\d{4}$/.test(password);

/** A private room lets in only whoever types its password; a room without one lets everyone in. */
export const canEnter = (password: string | null, attempt: string): boolean => password === null || attempt === password;

/** Take someone else off a seat. My own seat and empty seats are left alone. */
export function vacateSeat(room: Room, no: number): Room {
  const target = room.seats.find((s) => s.no === no);
  if (!target || !target.occupied || room.mySeat === no) return room;
  return { ...room, seats: mapSeat(room, no, (s) => ({ ...s, occupied: false })) };
}

/** Put another person on a seat, if the seat exists and is free and unlocked. */
export function seatGuest(room: Room, no: number): Room {
  const target = room.seats.find((s) => s.no === no);
  if (!target || target.occupied || target.locked) return room;
  return { ...room, seats: mapSeat(room, no, (s) => ({ ...s, occupied: true })) };
}

/** Add someone to the ban list. The room owner can never be banned, and nobody is listed twice. */
export function banMember(banned: readonly string[], id: string, ownerId: string): string[] {
  return id === ownerId || banned.includes(id) ? [...banned] : [...banned, id];
}

/** Give or take back a role or restriction (admin, mic mute). The room owner is never listed. */
export function toggleMember(list: readonly string[], id: string, ownerId: string): string[] {
  if (id === ownerId) return [...list];
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
