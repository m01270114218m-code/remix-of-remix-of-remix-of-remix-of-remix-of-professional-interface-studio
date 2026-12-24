import { ChevronRight, Lock } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Sheet } from "./panels";

export type EffectFlags = { entry: boolean; gift: boolean; lucky: boolean };

export function Switch({
  checked,
  onChange,
  label,
  light,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  light?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors",
        checked ? "justify-start bg-primary" : cn("justify-end", light ? "bg-sheet-line" : "bg-panel-soft"),
      )}
    >
      <span className={cn("size-6 rounded-full shadow", light ? "bg-sheet" : checked ? "bg-foreground" : "bg-foreground/35")} />
    </button>
  );
}

function SettingRow({
  title,
  checked,
  onChange,
  children,
}: {
  title: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4 bg-panel-soft/40 px-5 py-4">
        <span className="text-base">{title}</span>
        <Switch checked={checked} onChange={onChange} label={title} />
      </div>
      <p className="px-5 pb-6 pt-3 text-[11px] leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

/* ---------- Hide effects ---------- */
export function EffectsSheet({
  onClose,
  flags,
  onChange,
}: {
  onClose: () => void;
  flags: EffectFlags;
  onChange: (f: EffectFlags) => void;
}) {
  return (
    <Sheet label="اخفاء التأثيرات" onClose={onClose} className="pb-6">
      <SettingRow title="اخفاء تأثيرات الدخولة" checked={flags.entry} onChange={(v) => onChange({ ...flags, entry: v })}>
        بعد فتحه ، سيتم تشغيل تأثيرات دخولتك فقط ، ولن يتم تشغيل الباقي.
      </SettingRow>
      <SettingRow title="اخفاء تأثيرات الهدايا" checked={flags.gift} onChange={(v) => onChange({ ...flags, gift: v })}>
        بعد فتحه ، سيتم تشغيل تأثيرات هداياك فقط ، ولن يتم تشغيل الباقي.
      </SettingRow>
      <SettingRow title="حجب تأثيرات أكياس الحظ" checked={flags.lucky} onChange={(v) => onChange({ ...flags, lucky: v })}>
        بعد فتحه ، لن يتم تشغيل تأثيرات الرسوم المتحركة للعبة مثل رحلة الو او حقيبة الحظ{" "}
        <span className="text-destructive">* مما قد يؤدي إلى عدم القدرة على المشاركة في بعض الألعاب. يرجى الاختيار بعناية.</span>
      </SettingRow>
    </Sheet>
  );
}

/* ---------- Static frames ---------- */
export function FramesSheet({
  onClose,
  checked,
  onChange,
}: {
  onClose: () => void;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Sheet label="إعدادات الإطار" onClose={onClose} className="px-6 pb-16 pt-7">
      <div className="flex items-center justify-between gap-4">
        <span className="text-lg font-bold">تمكين الإطارات الثابتة</span>
        <Switch checked={checked} onChange={onChange} label="تمكين الإطارات الثابتة" />
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        عند الإيقاف، يعرض إطار الصورة الرمزية للميكروفون تأثيرات ديناميكية؛ وعند التشغيل، يتم إخفاء الإطار بالكامل.
      </p>
    </Sheet>
  );
}

/* ---------- Restrictions log ---------- */
export function RestrictionsSheet({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState(0);
  return (
    <Sheet label="سجل القيود" onClose={onClose} className="flex h-[58%] flex-col pb-8">
      <header className="relative flex h-16 shrink-0 items-center justify-center">
        <button type="button" aria-label="رجوع" onClick={onClose} className="absolute start-4">
          <ChevronRight className="size-7" />
        </button>
        <h2 className="text-lg font-bold">سجل القيود</h2>
      </header>
      <div role="tablist" className="flex gap-8 px-5">
        {["صاحب الغرفة", "المسؤول"].map((t, i) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === i}
            onClick={() => setTab(i)}
            className={cn("flex flex-col items-center gap-1.5 text-base", tab === i ? "text-foreground" : "text-muted-foreground")}
          >
            {t}
            <span className={cn("h-0.5 w-4 rounded-full", tab === i ? "bg-foreground" : "bg-transparent")} />
          </button>
        ))}
      </div>
      <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">لا يوجد بيانات الان</p>
      <p className="text-center text-xs text-muted-foreground">يتم الاحتفاظ بسجلات قيود الغرفة لآخر 30 يومًا فقط.</p>
    </Sheet>
  );
}

/* ---------- Chat settings ---------- */
export function ChatSettingsSheet({
  onClose,
  ownersOnly,
  onToggle,
  onClear,
}: {
  onClose: () => void;
  ownersOnly: boolean;
  onToggle: () => void;
  onClear: () => void;
}) {
  return (
    <Sheet label="إعداد الدردشة" onClose={onClose} className="rounded-t-2xl px-5 pb-8 pt-5 text-center">
      <h2 className="text-sm text-muted-foreground">إعداد الدردشة</h2>
      <button type="button" onClick={onToggle} className="mt-4 block w-full py-3 text-base font-bold">
        {ownersOnly ? "تبديل للسماح للجميع بالتحدث" : "تبديل للسماح فقط لأصحاب الغرفة والمشرف بالتحدث"}
      </button>
      <button type="button" onClick={onClear} className="block w-full py-3 text-base font-bold">
        مسح سجل الشات العام
      </button>
    </Sheet>
  );
}

/* ---------- Counter ---------- */
export function CounterSheet({
  onClose,
  running,
  onReset,
  onToggle,
}: {
  onClose: () => void;
  running: boolean;
  onReset: () => void;
  onToggle: () => void;
}) {
  return (
    <Sheet label="العداد" onClose={onClose} className="space-y-4 rounded-t-none px-8 pb-10 pt-7">
      <button type="button" onClick={onReset} className="block w-full rounded-full bg-primary py-3 text-base">
        إعادة تعيين العداد
      </button>
      <button type="button" onClick={onToggle} className="block w-full rounded-full bg-primary py-3 text-base">
        {running ? "إيقاف العداد" : "تشغيل العداد"}
      </button>
    </Sheet>
  );
}

/* ---------- Centered confirm dialog ---------- */
export function ConfirmDialog({
  label,
  title,
  children,
  stacked,
  onConfirm,
  onClose,
}: {
  label: string;
  title?: string;
  children: ReactNode;
  stacked?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-panel/70 px-8">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div
        role="dialog"
        aria-label={label}
        className="relative w-full animate-pop-in rounded-2xl bg-sheet px-5 pb-5 pt-6 text-sheet-foreground"
      >
        {title && <h2 className="text-center text-lg font-bold">{title}</h2>}
        <div className={cn("text-base leading-relaxed", title ? "mt-4" : "text-center")}>{children}</div>
        <div className={cn("mt-6 flex gap-2", stacked ? "flex-col px-4" : "flex-row-reverse")}>
          <button type="button" onClick={onConfirm} className="flex-1 rounded-full bg-primary py-2.5 text-lg text-primary-foreground">
            تأكيد
          </button>
          <button type="button" onClick={onClose} className="flex-1 rounded-full bg-sheet-line py-2.5 text-base text-sheet-muted">
            الغاء
          </button>
        </div>
      </div>
    </div>
  );
}

export function VideoDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: (reset: boolean) => void }) {
  const [reset, setReset] = useState(false);
  return (
    <ConfirmDialog label="التبديل إلى فيديو" title="التبديل إلى فيديو" onClose={onClose} onConfirm={() => onConfirm(reset)}>
      <div className="flex items-center justify-between gap-3">
        <span>هل تريد إعادة عداد الجاذبية؟</span>
        <Switch checked={reset} onChange={setReset} label="إعادة عداد الجاذبية" light />
      </div>
    </ConfirmDialog>
  );
}

/* ---------- Private room notice ---------- */
export function PrivateNotice({ password }: { password: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[60] flex items-center justify-center px-10">
      <div role="status" className="w-full animate-pop-in rounded bg-panel px-2 py-7 text-center text-foreground/80">
        <Lock className="mx-auto size-12 fill-foreground/85 text-foreground/85" aria-hidden />
        <p className="mt-4 text-lg">تم تعيينها كغرفة خاصة</p>
        <p className="mt-2 whitespace-nowrap text-[15px]">
          مطلوب كلمة مرور لدخول الغرفة : <span dir="ltr">{password}</span>
        </p>
      </div>
    </div>
  );
}
