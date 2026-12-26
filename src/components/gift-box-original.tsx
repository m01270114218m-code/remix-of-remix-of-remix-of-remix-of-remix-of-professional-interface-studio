import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronUp, Gift, User } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/gift-box-original-tabs';
import { bagGifts, categories, formatAmount, giftsFor } from '@/components/gift-box-original-data';
import { YamanCoin } from '@/components/gift-box-original-coin';

/** How long the combo button stays tappable after the last tap. */
export const COMBO_MS = 3000;
const quantities = [1, 10, 99, 520, 1314];
const slots = [1, 2, 3, 4];
const PAGE_SIZE = 8;

/** Lets a mouse drag a horizontal scroller the way a finger does; a drag never counts as a click. */
function useDragScroll() {
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') drag.current = { x: e.clientX, scroll: e.currentTarget.scrollLeft, moved: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      const delta = e.clientX - d.x;
      if (Math.abs(delta) > 5) {
        d.moved = true;
        e.currentTarget.scrollLeft = d.scroll - delta;
      }
    },
    onPointerUp: () => {
      if (drag.current && !drag.current.moved) drag.current = null;
    },
    onPointerLeave: () => {
      drag.current = null;
    },
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (drag.current?.moved) {
        e.preventDefault();
        e.stopPropagation();
      }
      drag.current = null;
    },
  };
}

type Props = {
  category?: string;
  budget?: number;
  /** Coins the viewer holds. Read only: the box never changes it. */
  balance?: number;
  onFilterChange: (category: string, budget: number) => void;
};

/** Embeddable demo panel. No room, real recipients, payments or balance writes. */
export function GiftBox({ category = 'all', balance = 0, onFilterChange }: Props) {
  const [recipients, setRecipients] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [combo, setCombo] = useState(0);
  const [comboLive, setComboLive] = useState(false);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(0);
  const scroller = useRef<HTMLDivElement | null>(null);
  const tabsDrag = useDragScroll();
  const giftsDrag = useDragScroll();
  const comboTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setReady(true);
    return () => {
      if (comboTimer.current) clearTimeout(comboTimer.current);
    };
  }, []);

  const gifts = bagOpen ? bagGifts : giftsFor(category);
  const selected = gifts.find((g) => g.id === selectedId) ?? gifts[0];
  const view = bagOpen ? 'bag' : category;
  // Pages of two rows of four, swiped sideways.
  const pages: (typeof gifts)[] = [];
  for (let i = 0; i < gifts.length; i += PAGE_SIZE) pages.push(gifts.slice(i, i + PAGE_SIZE));

  // Every category opens at its first gift, whatever was scrolled before.
  // The host app's router may restore an old scroll position after the switch, so reset once more on the next frame.
  useEffect(() => {
    const reset = () => {
      if (scroller.current) scroller.current.scrollLeft = 0;
      setPage(0);
    };
    reset();
    const frame = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(frame);
  }, [view]);

  const endPreview = () => {
    if (comboTimer.current) clearTimeout(comboTimer.current);
    setComboLive(false);
    setCombo(0);
  };
  /** Preview only: counts taps on screen, never sends or charges anything. */
  const hit = (next: number) => {
    if (comboTimer.current) clearTimeout(comboTimer.current);
    setCombo(next);
    setComboLive(true);
    comboTimer.current = setTimeout(() => setComboLive(false), COMBO_MS);
  };

  // While the combo runs the box steps aside and only the combo button stays, centred.
  if (comboLive) {
    return (
      <div className="combo-stage" dir="rtl">
        <button className="combo-button" aria-label={`كومبو ×${combo}`} onClick={() => hit(combo + 1)}>
          <span key={`b${combo}`} className="combo-burst" aria-hidden="true" />
          <svg key={combo} className="combo-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="combo-track" cx="50" cy="50" r="46" />
            <circle className="combo-progress" cx="50" cy="50" r="46" />
          </svg>
          <span className="combo-core">
            <span key={`n${combo}`} className="combo-count">
              <small>×</small>
              {combo}
            </span>
            <span className="combo-label">كومبو</span>
          </span>
        </button>
      </div>
    );
  }

  return (
    <section className="reference-box" aria-label="صندوق الهدايا" dir="rtl">
      <span className="reference-handle" aria-hidden="true" />
      <div className="reference-recipients">
        <span>إرسال :</span>
        <div className="recipient-slots" aria-label="أماكن مستلمين تجريبية">
          {slots.map((id) => (
            <button
              key={id}
              aria-label={`المستلم التجريبي ${id}`}
              aria-pressed={recipients.includes(id)}
              className={recipients.includes(id) ? 'selected' : ''}
              onClick={() => {
                setRecipients([id]);
                endPreview();
              }}
            >
              <User size={16} />
              {recipients.includes(id) && (
                <span className="recipient-check">
                  <Check size={10} />
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          className="recipient-all"
          aria-label="كل المستلمين التجريبيين"
          aria-pressed={recipients.length === slots.length}
          onClick={() => {
            setRecipients(recipients.length === slots.length ? [] : slots);
            endPreview();
          }}
        >
          All <ChevronDown size={13} />
        </button>
      </div>

      <Tabs
        dir="rtl"
        value={bagOpen ? 'bag' : category}
        onValueChange={(value) => {
          setBagOpen(false);
          onFilterChange(value, 0);
          endPreview();
        }}
      >
        <TabsList
          className="reference-tabs"
          aria-label="فئات الهدايا"
          {...tabsDrag}
        >
          {categories.map((c) => (
            <TabsTrigger key={c.id} value={c.id} className="reference-tab">
              {c.id === 'all' && <ChevronUp size={13} />} {c.name}
            </TabsTrigger>
          ))}
          <button
            className="reference-bag"
            aria-label="الحقيبة"
            aria-pressed={bagOpen}
            onClick={() => {
              setBagOpen(!bagOpen);
              endPreview();
            }}
          >
            <Gift size={23} />
          </button>
        </TabsList>
      </Tabs>

      {bagOpen && <p className="bag-note">هداياك في الحقيبة</p>}
      <div
        key={view}
        ref={scroller}
        className="reference-gifts"
        aria-label={bagOpen ? 'محتويات الحقيبة التجريبية' : 'الهدايا التجريبية'}
        onScroll={(e) => setPage(Math.round(Math.abs(e.currentTarget.scrollLeft) / Math.max(1, e.currentTarget.clientWidth)))}
        {...giftsDrag}
      >
        {pages.map((items, c) => (
          <div key={c} className="gift-page">
            {items.map((g) => (
              <button
                key={g.id}
                className="reference-gift"
                aria-label={`اختيار ${g.name}`}
                aria-pressed={g.id === selected?.id}
                onClick={() => {
                  setSelectedId(g.id);
                  endPreview();
                }}
              >
                {g.lucky && <span className="gift-badge">حظ</span>}
                {g.owned !== undefined && <span className="gift-owned">×{g.owned}</span>}
                <img src={g.image} width={384} height={384} alt="" draggable={false} {...(c === 0 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />
                <span className="gift-name">{g.name}</span>
                <span className="gift-price">
                  <YamanCoin size={15} /> {formatAmount(g.price)}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="gift-dots" aria-hidden="true">
        {pages.length > 1 && pages.map((_, p) => <span key={p} className={p === Math.min(page, pages.length - 1) ? 'active' : ''} />)}
      </div>

      <footer className="reference-footer">
        <button className="reference-balance" aria-label={balance === 0 ? 'الرصيد التجريبي صفر' : `الرصيد التجريبي ${balance}`}>
          <YamanCoin size={22} />
          <strong>{formatAmount(balance)}</strong>
          <ChevronLeft size={16} />
        </button>
        <div className="reference-quantities">
          {quantities.map((q) => (
            <button
              key={q}
              aria-label={`العدد ${q}`}
              aria-pressed={quantity === q}
              className={quantity === q ? 'active' : ''}
              onClick={() => {
                setQuantity(q);
                endPreview();
              }}
            >
              {q}
            </button>
          ))}
        </div>
        <button className="reference-send" disabled={!ready || !selected} onClick={() => hit(1)}>
          إهداء
        </button>
      </footer>

    </section>
  );
}
