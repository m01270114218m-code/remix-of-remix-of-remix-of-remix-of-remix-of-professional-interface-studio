import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronUp, Gift, User } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/gift-box-original-tabs';
import { formatAmount, type DemoGift } from '@/components/gift-box-original-data';
import { YamanCoin } from '@/components/gift-box-original-coin';
import { SvgaAssetPlayer } from '@/components/rooms/svga-player';

export type GiftBoxRecipient = { id: string; seat: number; name: string; avatar: string };
type Props = {
  category?: string;
  balance: number;
  gifts: DemoGift[];
  recipients: GiftBoxRecipient[];
  onSendGift: (gift: DemoGift, quantity: number, recipientIds: string[]) => Promise<boolean>;
  onFilterChange: (category: string) => void;
};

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
    onPointerUp: () => { if (drag.current && !drag.current.moved) drag.current = null; },
    onPointerLeave: () => { drag.current = null; },
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (drag.current?.moved) {
        e.preventDefault();
        e.stopPropagation();
      }
      drag.current = null;
    },
  };
}

function StaticGiftImage({ src, priority }: { src: string; priority: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    const image = new Image();
    image.decoding = "async";
    if (priority) image.fetchPriority = "high";
    image.onload = () => {
      const canvas = canvasRef.current;
      if (!active || !canvas || !image.naturalWidth || !image.naturalHeight) return;
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0);
    };
    image.onerror = () => { if (active) console.warn("Gift preview image failed to load", src); };
    image.src = src;
    return () => { active = false; image.onload = null; image.onerror = null; };
  }, [src, priority]);
  return <canvas ref={canvasRef} className="gift-preview-art gift-preview-canvas" aria-hidden="true" />;
}

function GiftArtwork({ gift, priority }: { gift: DemoGift; priority: boolean }) {
  const mime = (gift.mediaType || '').toLowerCase();
  if (mime.includes('svga')) return <SvgaAssetPlayer src={gift.image} className="gift-preview-art" loops={0} staticFrame muteAudio contentMode="AspectFit" naturalSize />;
  if (mime.startsWith('video/')) return <video src={gift.image} muted playsInline preload={priority ? "auto" : "metadata"} className="gift-preview-art" onLoadedData={(event) => {
    const video = event.currentTarget;
    video.pause();
    try { video.currentTime = Math.min(1 / 24, Math.max(0, (video.duration || 1) / 2)); } catch { /* retain the decoded frame */ }
  }} onSeeked={(event) => event.currentTarget.pause()} />;
  return <StaticGiftImage src={gift.image} priority={priority} />;
}

/** Original gift-box layout, populated only from the live published gift catalog. */
export function GiftBox({ category = 'all', balance, gifts, recipients, onSendGift, onFilterChange }: Props) {
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(0);
  const scroller = useRef<HTMLDivElement | null>(null);
  const tabsDrag = useDragScroll();
  const giftsDrag = useDragScroll();
  const quantities = [1, 10, 99, 520, 1314];

  const visibleGifts = useMemo(() => {
    if (bagOpen) return [];
    if (category === 'all') return gifts;
    return gifts.filter((gift) => gift.category === category);
  }, [bagOpen, category, gifts]);
  const selected = visibleGifts.find((gift) => gift.id === selectedId) ?? visibleGifts[0];
  const view = bagOpen ? 'bag' : category;
  const pages: DemoGift[][] = [];
  for (let i = 0; i < visibleGifts.length; i += 8) pages.push(visibleGifts.slice(i, i + 8));
  const selectedRecipientCount = selectedRecipients.length;
  const total = (selected?.price ?? 0) * quantity * selectedRecipientCount;
  const enoughBalance = total > 0 && total <= Math.max(0, balance);

  useEffect(() => {
    setReady(true);
    return () => setReady(false);
  }, []);

  useEffect(() => {
    setSelectedId(visibleGifts[0]?.id ?? null);
    setPage(0);
    if (scroller.current) scroller.current.scrollLeft = 0;
  }, [view, gifts]);

  const recipientIds = recipients.map((recipient) => recipient.id);
  const recipientKey = recipientIds.join("|");
  const previousRecipientIds = useRef<string[]>([]);
  useEffect(() => {
    const previous = previousRecipientIds.current;
    setSelectedRecipients((current) => {
      const wasAllSelected = previous.length > 0
        && current.length === previous.length
        && previous.every((id) => current.includes(id));
      const valid = current.filter((id) => recipientIds.includes(id));
      if (previous.length === 0 && recipientIds.length > 0) return recipientIds;
      return wasAllSelected ? recipientIds : valid;
    });
    previousRecipientIds.current = recipientIds;
  }, [recipientKey]);

  const toggleRecipient = (id: string) => {
    setSelectedRecipients((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  };

  const send = async () => {
    if (!ready || sending || !selected || !selectedRecipients.length || !enoughBalance) return;
    setSending(true);
    try {
      await onSendGift(selected, quantity, selectedRecipients);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="reference-box" aria-label="صندوق الهدايا" dir="rtl" onClick={(event) => event.stopPropagation()}>
      <span className="reference-handle" aria-hidden="true" />
      <div className="reference-recipients">
        <span>إرسال :</span>
        <div className="recipient-slots" aria-label="مستلمو الهدية" aria-live="polite">
          {recipients.length === 0 ? (
            <span className="recipient-empty">لا يوجد أعضاء متاحون للإهداء الآن</span>
          ) : recipients.map((recipient) => (
            <button
              key={recipient.id}
              type="button"
              aria-label={'اختيار ' + recipient.name}
              aria-pressed={selectedRecipients.includes(recipient.id)}
              className={selectedRecipients.includes(recipient.id) ? 'selected' : ''}
              title={recipient.name}
              onClick={() => toggleRecipient(recipient.id)}
            >
              {recipient.avatar ? <img src={recipient.avatar} alt="" /> : <User size={16} />}
              {selectedRecipients.includes(recipient.id) && <span className="recipient-check"><Check size={10} /></span>}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="recipient-all"
          aria-label="كل المستلمين"
          aria-pressed={recipients.length > 0 && selectedRecipients.length === recipients.length}
          disabled={!recipients.length}
          onClick={() => setSelectedRecipients(selectedRecipients.length === recipients.length ? [recipients[0]?.id].filter(Boolean) as string[] : recipients.map((recipient) => recipient.id))}
        >
          الكل <ChevronDown size={13} />
        </button>
      </div>

      <Tabs dir="rtl" value={bagOpen ? 'bag' : category} onValueChange={(value) => { setBagOpen(false); onFilterChange(value); }}>
        <TabsList className="reference-tabs" aria-label="فئات الهدايا" {...tabsDrag}>
          <TabsTrigger value="all" className="reference-tab"><ChevronUp size={13} /> الهدايا</TabsTrigger>
          <TabsTrigger value="luck" className="reference-tab">هدايا الحظ</TabsTrigger>
          <TabsTrigger value="famous" className="reference-tab">المشاهير</TabsTrigger>
          <button type="button" className="reference-bag" aria-label="الحقيبة" aria-pressed={bagOpen} onClick={() => setBagOpen(!bagOpen)}><Gift size={23} /></button>
        </TabsList>
      </Tabs>

      {bagOpen && <p className="bag-note">الحقيبة فارغة حالياً</p>}
      <div
        key={view}
        ref={scroller}
        className="reference-gifts"
        aria-label={bagOpen ? 'الحقيبة' : 'الهدايا المنشورة'}
        onScroll={(e) => setPage(Math.round(Math.abs(e.currentTarget.scrollLeft) / Math.max(1, e.currentTarget.clientWidth)))}
        {...giftsDrag}
      >
        {pages.map((items, pageIndex) => {
          if (Math.abs(pageIndex - page) > 1) return <div key={pageIndex} className="gift-page" aria-hidden="true" />;
          return (
            <div key={pageIndex} className="gift-page">
              {items.map((gift) => (
                <button
                  key={gift.id}
                  type="button"
                  className="reference-gift"
                  aria-label={'اختيار ' + gift.name}
                  aria-pressed={gift.id === selected?.id}
                  onClick={() => setSelectedId(gift.id)}
                >
                  {gift.lucky && <span className="gift-badge">حظ</span>}
                  <GiftArtwork gift={gift} priority={Math.abs(pageIndex - page) === 0} />
                  <span className="gift-name">{gift.name}</span>
                  <span className="gift-price"><YamanCoin size={15} /> {formatAmount(gift.price)}</span>
                </button>
              ))}
            </div>
          );
        })}
        {!bagOpen && !visibleGifts.length && <p className="gift-box-empty">لا توجد هدايا منشورة في هذا القسم حالياً</p>}
      </div>
      <div className="gift-dots" aria-hidden="true">
        {pages.length > 1 && pages.map((_, index) => <span key={index} className={index === Math.min(page, pages.length - 1) ? 'active' : ''} />)}
      </div>

      <footer className="reference-footer">
        <div className="reference-balance" aria-label={'رصيدك ' + balance}>
          <YamanCoin size={22} />
          <strong>{formatAmount(balance)}</strong>
          <ChevronLeft size={16} />
        </div>
        <div className="reference-quantities">
          {quantities.map((amount) => (
            <button key={amount} type="button" aria-label={'العدد ' + amount} aria-pressed={quantity === amount} className={quantity === amount ? 'active' : ''} onClick={() => setQuantity(amount)}>{amount}</button>
          ))}
        </div>
        <button type="button" className="reference-send" disabled={!ready || sending || !selected || !selectedRecipients.length || !enoughBalance} onClick={() => void send()}>
          {sending ? 'جارٍ الإرسال' : 'إهداء'}
        </button>
      </footer>
      {!bagOpen && selected && selectedRecipients.length > 0 && total > balance && <p className="gift-box-balance-warning">رصيدك غير كافٍ لهذه الكمية</p>}
     </section>
  );
}
