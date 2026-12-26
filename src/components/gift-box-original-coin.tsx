import coinSmall from '@/assets/gift-box-original/coin-small.webp';
import coin from '@/assets/gift-box-original/coin.webp';

/** Yaman Live gold coin, the currency mark shown beside prices and the balance. */
export function YamanCoin({ size = 16, title = '' }: { size?: number; title?: string }) {
  // Small sizes use a copy prepared for them: the large render turns muddy when the browser shrinks it.
  const src = size <= 32 ? coinSmall : coin;
  return <img className="yaman-coin" src={src} width={size} height={size} alt={title} draggable={false} />;
}
