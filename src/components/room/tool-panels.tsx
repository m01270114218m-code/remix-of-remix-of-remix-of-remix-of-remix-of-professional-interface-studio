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

/* ---------- Room operation and kick logs ---------- */
export function RestrictionsSheet({ onClose, logs }: {
  onClose: () => void;
  logs: { id: string; actor_name: string; target_name: string; action_key: string; metadata: Record<string, unknown>; created_at: string }[];
}) {
  const [tab, setTab] = useState<"kicks" | "operations">("kicks");
  const kickActions = new Set(["member_kicked", "kick_lifted"]);
  const rows = logs.filter((row) => tab === "kicks" ? kickActions.has(row.action_key) : !kickActions.has(row.action_key));
  const labels: Record<string, string> = {
    member_kicked: "طرد عضو",
    kick_lifted: "إلغاء الطرد",
    member_banned: "حظر عضو",
    member_unbanned: "إلغاء الحظر",
    room_info_updated: "تعديل بيانات الغرفة",
    room_mode_changed: "تغيير نمط الغرفة",
    room_privacy_changed: "تغيير خصوصية الغرفة",
    member_muted: "كتم الميك",
    member_unmuted: "إلغاء كتم الميك",
    admin_granted: "تعيين مشرف",
    admin_revoked: "إزالة مشرف",
    member_unseated: "إنزال عضو من الميك",
  };
  const duration = (value: unknown) => value === null || value === undefined ? "دائم" : Number(value) === 60 ? "ساعة" : Number(value) === 1440 ? "يوم" : Number(value) === 2880 ? "يومين" : "";
  return (
    <Sheet label="سجلات الغرفة" onClose={onClose} className="flex h-[68%] flex-col pb-8">
      <header className="relative flex h-16 shrink-0 items-center justify-center">
        <button type="button" aria-label="رجوع" onClick={onClose} className="absolute start-4">
          <ChevronRight className="size-7" />
        </button>
        <h2 className="text-lg font-bold">سجلات الغرفة</h2>
      </header>
      <div role="tablist" className="flex gap-8 px-5">
        {([{id:"kicks",label:"سجلات الطرد"},{id:"operations",label:"سجلات التشغيل"}] as const).map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn("flex flex-col items-center gap-1.5 text-base", tab === item.id ? "text-foreground" : "text-muted-foreground")}>
            {item.label}
            <span className={cn("h-0.5 w-4 rounded-full", tab === item.id ? "bg-foreground" : "bg-transparent")} />
          </button>
        ))}
      </div>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pt-3">
        {rows.length ? (
          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold">{labels[row.action_key] ?? row.action_key}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {row.actor_name}{row.target_name ? " ← " + row.target_name : ""}
                    {tab === "kicks" && row.action_key === "member_kicked" ? " · " + duration(row.metadata?.duration_minutes) : ""}
                  </p>
                </div>
                <time className="shrink-0 text-[10px] text-muted-foreground" dir="ltr">
                  {new Date(row.created_at).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex h-full items-center justify-center text-sm text-muted-foreground">لا توجد سجلات حالياً</p>
        )}
      </div>
      <p className="pt-2 text-center text-xs text-muted-foreground">السجلات محفوظة في قاعدة بيانات التطبيق.</p>
    </Sheet>
  );
}

/* ---------- Chat settings ---------- */
export function ChatSettingsSheet({
  onClose,
  onClear,
}: {
  onClose: () => void;
  onClear: () => void;
}) {
  return (
    <Sheet label="إعداد الدردشة" onClose={onClose} className="rounded-t-2xl px-5 pb-8 pt-5 text-center">
      <h2 className="text-sm text-muted-foreground">إعداد الدردشة</h2>
      <button type="button" onClick={onClear} className="mt-4 block w-full rounded-full bg-destructive/10 py-3 text-base font-bold text-destructive">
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
