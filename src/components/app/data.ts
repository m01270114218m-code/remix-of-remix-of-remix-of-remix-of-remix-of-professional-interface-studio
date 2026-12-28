import bg from "@/assets/bg.webp";
import mask from "@/assets/mask.webp";

export const images = { ice: bg };
export const avatarAt = (_index: number) => mask;
export const bundledAssets: Record<string, string> = {};

export type Room = {
  id: string;
  dbId?: string;
  name: string;
  flag: string;
  vip: number;
  online: number;
  img: string;
  bg?: string;
  host: string;
  hostId: string;
  badges: string[];
  tag: string;
  notice: string;
  cloud?: boolean;
  ownerId?: string;
};

export function installCatalog(_items: readonly unknown[]) {}
export function installRooms(_rooms: readonly Room[]) {}
