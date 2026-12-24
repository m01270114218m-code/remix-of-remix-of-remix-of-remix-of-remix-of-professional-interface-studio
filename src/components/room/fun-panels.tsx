import { ChevronRight, CircleHelp, X } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { IMG, LUCKY_BAGS, LUCKY_COUNTS, LUCKY_DELAYS, LUCKY_PRICES, PK_MINUTES, PK_SIZES, ROOM_MODES, type RoomMode } from "./data";
import { Coin, Sheet } from "./panels";

/* ---------- Room mode ---------- */
export function RoomModeSheet({
  current,
  onClose,
  onConfirm,
}: {
  current: string;
  onClose: () => void;
  onConfirm: (mode: RoomMode) => void;
}) {
  const [picked, setPicked] = useState(current);
  const mode = ROOM_MODES.find((m) => m.id === picked) ?? ROOM_MODES[0];
  if (!mode) return null;
  return (
    <Sheet label="نمط الغرفة" onClose={onClose} className="pb-5 pt-4">
      <div className="relative flex items-center justify-center px-4">
        <button type="button" aria-label="رجوع" onClick={onClose} className="absolute start-4">
          <ChevronRight className="size-5" />
        </button>
        <h2 className="text-sm font-bold">نمط الغرفة</h2>
      </div>
      <div role="radiogroup" aria-label="الأنماط" className="no-scrollbar mt-4 flex gap-3 overflow-x-auto px-4 pb-1 pt-1.5">
        {ROOM_MODES.map((m) => {
          const on = m.id === mode.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPicked(m.id)}
              className="relative flex w-12 shrink-0 flex-col items-center gap-1.5"
            >
              <span className={cn("block rounded-full p-[2px]", on ? "gold-ring" : "opacity-70")}>
                <img src={m.icon} alt="" className="size-11 rounded-full object-cover" />
              </span>
              {m.isNew && (
                <span className="absolute -end-1 -top-1 rounded-full bg-destructive px-1 text-[8px] font-bold leading-[13px]">NEW</span>
              )}
              <span className={cn("text-[11px]", on ? "font-bold text-gold" : "text-muted-foreground")}>{m.label}</span>
            </button>
          );
        })}
      </div>
      <img
        src={mode.layout}
        alt={`شكل مقاعد نمط ${mode.label}`}
        className="mx-4 mt-3 aspect-[658/396] w-[calc(100%_-_2rem)] rounded-xl border border-gold/80 object-cover"
      />
      <p className="mt-3 text-center text-xs text-gold">
        <span dir="ltr">{mode.seats}</span> المتحدث{mode.id === "video" ? " + فيديو" : ""}
      </p>
      <button
        type="button"
        onClick={() => onConfirm(mode)}
        className="mx-4 mt-4 block h-10 w-[calc(100%_-_2rem)] rounded-full bg-primary text-sm font-bold text-primary-foreground"
      >
        تأكيد
      </button>
    </Sheet>
  );
}

/* ---------- Lucky bag ---------- */
function Chips<T extends number>({
  label,
  values,
  value,
  onChange,
  text,
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (v: T) => void;
  text: (v: T) => string;
}) {
  return (
    <>
      <h3 className="mt-3 text-xs font-bold">{label}</h3>
      <div role="radiogroup" aria-label={label} className="mt-1.5 grid grid-cols-4 gap-1.5">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === value}
            onClick={() => onChange(v)}
            className={cn("h-7 truncate rounded-md px-1 text-[11px]", v === value ? "lucky-chip-active font-bold" : "lucky-chip")}
          >
            {text(v)}
          </button>
        ))}
      </div>
    </>
  );
}

export function LuckyBagSheet({
  onClose,
  onSend,
}: {
  onClose: () => void;
  onSend: (bag: string, price: number, count: number, delay: number) => void;
}) {
  const [bag, setBag] = useState(0);
  const [price, setPrice] = useState<number>(LUCKY_PRICES[0]);
  const [count, setCount] = useState<number>(LUCKY_COUNTS[0]);
  const [delay, setDelay] = useState<number>(LUCKY_DELAYS[0]);
  return (
    <Sheet label="حقيبة الحظ" onClose={onClose} className="lucky-surface max-h-[86%] pb-4">
      <img src={IMG.luckyBag} alt="" className="h-20 w-full object-cover" />
      <div className="px-3">
        <div role="tablist" aria-label="نوع الحقيبة" className="lucky-chip -mt-3 relative grid grid-cols-3 rounded-full p-0.5">
          {LUCKY_BAGS.map((b, i) => (
            <button
              key={b}
              type="button"
              role="tab"
              aria-selected={i === bag}
              onClick={() => setBag(i)}
              className={cn("h-8 rounded-full px-1 text-[11px] leading-tight", i === bag ? "lucky-chip-active font-bold" : "font-medium")}
            >
              {b}
            </button>
          ))}
        </div>
        <h3 className="mt-3 text-xs font-bold">سعر وحدة الهدايا</h3>
        <div role="radiogroup" aria-label="سعر وحدة الهدايا" className="mt-1.5 grid grid-cols-4 gap-1.5">
          {LUCKY_PRICES.map((p, i) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={p === price}
              aria-label={String(p)}
              onClick={() => setPrice(p)}
              className={cn("flex h-[74px] flex-col items-center justify-end rounded-md pb-1", p === price ? "lucky-card-active" : "lucky-card")}
            >
              <span className="flex flex-1 flex-wrap items-center justify-center -space-x-1.5 px-1" dir="ltr">
                {Array.from({ length: i * 2 + 1 }, (_, k) => (
                  <Coin key={k} className={cn("size-5", k % 2 === 1 && "-mt-2.5")} />
                ))}
              </span>
              <span className="flex items-center gap-0.5 text-[11px] font-bold" dir="ltr">
                <Coin className="size-3" /> {p}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] opacity-80">يمكن للآخرين انتزاع كمية عشوائية من الكوينزات من الحقيبة</p>
        <Chips label="عدد المحظوظين" values={LUCKY_COUNTS} value={count} onChange={setCount} text={String} />
        <Chips
          label="العد التنازلي"
          values={LUCKY_DELAYS}
          value={delay}
          onChange={setDelay}
          text={(d) => (d === 0 ? "إصدار على الفور" : `بعد ${d} دقيقة`)}
        />
        <p className="mt-3 text-center text-[11px]">
          الإجمالي <span className="font-bold" aria-label="تكلفة الحقيبة" dir="ltr">{price * count}</span>
        </p>
        <button
          type="button"
          onClick={() => onSend(LUCKY_BAGS[bag] ?? "حقيبة الحظ", price, count, delay)}
          className="lucky-send mx-auto mt-1.5 block h-10 rounded-full px-10 text-base font-black"
        >
          أرسل حقيبة الحظ
        </button>
      </div>
    </Sheet>
  );
}

/* ---------- PK ---------- */
function PkChoices<T extends string | number>({
  label,
  values,
  value,
  onChange,
  text,
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (v: T) => void;
  text: (v: T) => string;
}) {
  return (
    <>
      <h3 className="mt-4 text-sm font-bold">{label}</h3>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-3 gap-2.5">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={v === value}
            onClick={() => onChange(v)}
            className={cn("h-8 rounded-full text-xs", v === value ? "gold-button font-bold" : "pk-chip")}
          >
            {text(v)}
          </button>
        ))}
      </div>
    </>
  );
}

export function PkSheet({ onClose, onStart }: { onClose: () => void; onStart: (minutes: number, size: string) => void }) {
  const [minutes, setMinutes] = useState<number>(PK_MINUTES[0]);
  const [size, setSize] = useState<string>(PK_SIZES[0]);
  return (
    <Sheet label="PK الغرفة" onClose={onClose} className="pk-surface px-4 pb-6 pt-3">
      <div className="relative flex items-center justify-between">
        <span className="flex size-6 items-center justify-center text-gold"><CircleHelp className="size-5" aria-hidden /></span>
        <span className="combo-number absolute inset-x-0 text-center text-3xl font-black italic leading-none" dir="ltr">PK</span>
        <button type="button" aria-label="إغلاق PK" onClick={onClose} className="relative text-gold"><X className="size-6" strokeWidth={3} /></button>
      </div>
      <PkChoices label="وقت PK" values={PK_MINUTES} value={minutes} onChange={setMinutes} text={(m) => `${m} دقيقة`} />
      <PkChoices label="عدد PK" values={PK_SIZES} value={size} onChange={setSize} text={(s) => s} />
      <button type="button" onClick={() => onStart(minutes, size)} className="gold-button mx-auto mt-6 block h-10 rounded-full px-14 text-base font-bold">
        التالي
      </button>
    </Sheet>
  );
}

/** Counts a running PK down in the room; tapping it ends the PK early. */
export function PkTimer({ endsAt, size, onEnd }: { endsAt: number; size: string; onEnd: (finished: boolean) => void }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
  useEffect(() => {
    const id = window.setInterval(() => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))), 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);
  useEffect(() => {
    if (left === 0) onEnd(true);
  }, [left, onEnd]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <button
      type="button"
      aria-label="إنهاء PK"
      onClick={() => onEnd(false)}
      className="pk-chip flex h-5 items-center gap-1 rounded-full px-2 text-[10px] font-bold"
      dir="ltr"
    >
      <span className="italic text-gold">PK</span> {size} <span role="timer">{mm}:{ss}</span>
    </button>
  );
}
