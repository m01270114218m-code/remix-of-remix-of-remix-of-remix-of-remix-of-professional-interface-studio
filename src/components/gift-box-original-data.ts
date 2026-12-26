import bouquet from '@/assets/gift-box-original/bouquet.webp';
import butterfly from '@/assets/gift-box-original/butterfly.webp';
import cake from '@/assets/gift-box-original/cake.webp';
import car from '@/assets/gift-box-original/car.webp';
import castle from '@/assets/gift-box-original/castle.webp';
import crown from '@/assets/gift-box-original/crown.webp';
import diamond from '@/assets/gift-box-original/diamond.webp';
import heart from '@/assets/gift-box-original/heart.webp';
import perfume from '@/assets/gift-box-original/perfume.webp';
import present from '@/assets/gift-box-original/present.webp';
import ring from '@/assets/gift-box-original/ring.webp';
import rocket from '@/assets/gift-box-original/rocket.webp';
import rose from '@/assets/gift-box-original/rose.webp';
import teddy from '@/assets/gift-box-original/teddy.webp';
import trophy from '@/assets/gift-box-original/trophy.webp';
import yacht from '@/assets/gift-box-original/yacht.webp';

/** Demo content only: nothing here is a real catalogue, price or inventory. */
export type DemoGift = { id: string; name: string; image: string; price: number; lucky?: boolean; owned?: number; category?: "all" | "luck" | "famous"; mediaType?: string };

export const categories = [
  { id: 'all', name: 'الهدايا' },
  { id: 'luck', name: 'هدايا الحظ' },
  { id: 'famous', name: 'المشاهير' },
];

type Art = { name: string; image: string };
const art = {
  rose: { name: 'وردة', image: rose },
  heart: { name: 'قلب', image: heart },
  bouquet: { name: 'باقة ورد', image: bouquet },
  cake: { name: 'كيكة', image: cake },
  teddy: { name: 'دبدوب', image: teddy },
  perfume: { name: 'عطر', image: perfume },
  ring: { name: 'خاتم', image: ring },
  car: { name: 'سيارة', image: car },
  present: { name: 'صندوق', image: present },
  butterfly: { name: 'فراشة', image: butterfly },
  diamond: { name: 'ماسة', image: diamond },
  rocket: { name: 'صاروخ', image: rocket },
  crown: { name: 'تاج', image: crown },
  trophy: { name: 'كأس', image: trophy },
  castle: { name: 'قلعة', image: castle },
  yacht: { name: 'يخت', image: yacht },
} satisfies Record<string, Art>;
type ArtId = keyof typeof art;

/** Ten gifts per category; pictures repeat across categories on purpose. */
function build(prefix: string, items: [ArtId, number][], lucky = false): DemoGift[] {
  return items.map(([key, price]) => ({
    id: `${prefix}-${key}`,
    name: lucky ? `${art[key].name} الحظ` : art[key].name,
    image: art[key].image,
    price,
    ...(lucky ? { lucky: true } : {}),
  }));
}

const regular = build('all', [['rose', 100], ['heart', 200], ['bouquet', 500], ['cake', 800], ['teddy', 1000], ['perfume', 2000], ['butterfly', 3000], ['ring', 5000], ['diamond', 8000], ['car', 10000]]);
const lucky = build('luck', [['present', 10], ['butterfly', 50], ['rose', 80], ['diamond', 100], ['heart', 200], ['cake', 300], ['rocket', 500], ['teddy', 800], ['ring', 1000], ['trophy', 2000]], true);
const famous = build('famous', [['crown', 20000], ['trophy', 30000], ['ring', 35000], ['diamond', 40000], ['car', 45000], ['castle', 50000], ['rocket', 60000], ['perfume', 70000], ['bouquet', 80000], ['yacht', 1000000]]);

const byCategory: Record<string, DemoGift[]> = { all: regular, luck: lucky, famous };

export function giftsFor(category: string): DemoGift[] {
  return byCategory[category] ?? regular;
}

/** What the demo viewer "owns" in the bag. */
export const bagGifts: DemoGift[] = [
  { id: 'bag-rose', ...art.rose, price: 100, owned: 5 },
  { id: 'bag-heart', ...art.heart, price: 200, owned: 3 },
  { id: 'bag-present', name: 'صندوق الحظ', image: art.present.image, price: 10, lucky: true, owned: 2 },
  { id: 'bag-crown', ...art.crown, price: 20000, owned: 1 },
];

/** Short amounts for narrow tiles: 950, 1K, 2.5K, 1M. */
export function formatAmount(value: number): string {
  const short = (n: number) => String(Math.floor(n * 10) / 10);
  if (value >= 1_000_000) return `${short(value / 1_000_000)}M`;
  if (value >= 1_000) return `${short(value / 1_000)}K`;
  return String(value);
}
