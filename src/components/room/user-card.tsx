import { Armchair, AtSign, Ban, ChevronLeft, Gem, LogOut, MapPin, MicOff, Mic, Settings, ShieldAlert, ShieldCheck, UserCheck, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { AvatarFrame, UserDisplayName } from "@/components/rooms/bits";
import type { ProfileCatalogAsset } from "@/lib/rooms-data";

import { FRAMED_VIP, IMG, type MemberTag } from "./data";
import { TagBadge } from "./info-pages";
import { Sheet, Sprite } from "./panels";
import { ConfirmDialog } from "./tool-panels";

export type CardUser = {
  no: number;
  name: string;
  img: string;
  uid: string;
  publicId?: string | number;
  vip: number;
  wealth: number;
  city: string;
  gifts: number;
  fans: number;
};

/** What the room owner can do to the person on the card. */
export type OwnerControls = {
  admin: boolean;
  canManageAdmins: boolean;
  micMuted: boolean;
  onMute: () => void;
  onUnseat: () => void;
  onAdmin: () => void;
  onKick: () => void;
  onBan: () => void;
};

function Control({ label, active, danger, onClick, children }: { label: string; active?: boolean; danger?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="flex flex-col items-center gap-2">
      <span
        className={cn(
          "flex size-12 items-center justify-center rounded-full bg-panel-soft text-foreground",
          active && "bg-primary",
          danger && "text-destructive",
        )}
      >
        {children}
      </span>
      <span className="text-center text-[11px] leading-tight text-muted-foreground">{label}</span>
    </button>
  );
}

/** The golden profile card that opens when a person in the room is tapped. */
export function UserCard({
  user,
  tag,
  frame,
  mine,
  followed,
  onClose,
  onOpenProfile,
  onGift,
  onFollow,
  onMention,
  onReport,
  onLeave,
  manage,
}: {
  user: CardUser;
  frame?: ProfileCatalogAsset | null;
  tag: MemberTag;
  mine: boolean;
  followed: boolean;
  onClose: () => void;
  onOpenProfile: () => void;
  onGift: () => void;
  onFollow: () => void;
  onMention: () => void;
  onReport: (category: string, details: string) => Promise<boolean>;
  onLeave: () => void;
  manage?: OwnerControls;
}) {
  const [managing, setManaging] = useState(false);
  const [ask, setAsk] = useState<null | "kick" | "ban">(null);
  const [reporting, setReporting] = useState(false);
  const [reportCategory, setReportCategory] = useState("inappropriate_content");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const action = "flex flex-1 items-center justify-center gap-1.5 text-sm font-medium";
  return (
    <Sheet label={`ملف ${user.name}`} onClose={onClose} className="max-h-[88%] overflow-visible rounded-none bg-transparent">
      <div className="vip-card relative mt-20 rounded-t-3xl bg-cover bg-top px-4 pb-4" style={{ backgroundImage: `url(${IMG.vipCard})` }}>
        <div className="absolute inset-x-0 -top-20 mx-auto size-40">
          {user.vip >= FRAMED_VIP ? (
            <>
              <button type="button" onClick={onOpenProfile} aria-label={`فتح الملف الشخصي ${user.name}`} className="absolute start-[24%] top-[23%] aspect-square w-[52%] overflow-visible rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                <img src={user.img} alt="" className="size-full rounded-full object-cover" />
                {frame ? <AvatarFrame asset={frame} /> : <img src={IMG.vipFrame} alt={`VIP${user.vip}`} className="absolute inset-0 size-full object-contain drop-shadow-xl" />}
              </button>
            </>
          ) : (
            <button type="button" onClick={onOpenProfile} aria-label={`فتح الملف الشخصي ${user.name}`} className="absolute start-[22%] top-[21%] block aspect-square w-[56%] overflow-visible rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <img src={user.img} alt="" className="size-full rounded-full object-cover ring-2 ring-gold" />
              {frame ? <AvatarFrame asset={frame} /> : null}
            </button>
          )}
        </div>
        {!mine && (
          <button type="button" onClick={() => setReporting(true)} className="absolute start-4 top-3 flex items-center gap-1 text-xs text-foreground/80">
            <ShieldAlert className="size-4" aria-hidden /> ابلاغ
          </button>
        )}

        {manage && (
          <button type="button" onClick={() => setManaging(true)} className="absolute end-4 top-3 flex items-center gap-1 text-xs text-gold">
            <Settings className="size-4" aria-hidden /> إدارة
          </button>
        )}

        <div className="pt-[84px] text-center">
          <UserDisplayName name={user.name} vip={user.vip} className="text-lg" />
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-foreground/75">
            <span dir="ltr">UID:{user.publicId ?? user.uid}</span>
            <span className="flex items-center gap-1 text-gold">
              <MapPin className="size-3.5" aria-hidden /> {user.city}
            </span>
            <TagBadge tag={tag} className="px-2 text-[10px] leading-4" />
          </p>
        </div>

        <div className="mt-3 flex items-center justify-center gap-3 border-t border-gold/25 pt-3">
          {user.vip > 0 ? <span className="vip-plate rounded-md px-2.5 py-1 text-xs font-black" dir="ltr">VIP{user.vip}</span> : null}
          <span className="flex items-center gap-2 rounded-lg bg-primary px-2.5 py-1">
            <span className="text-end text-[9px] leading-tight text-foreground/80">
              مستوى الثروة<br /><span className="text-xs text-foreground" dir="ltr">Lv.{user.wealth}</span>
            </span>
            <Gem className="size-5 text-mint" aria-hidden />
          </span>
        </div>

        <button type="button" onClick={onGift} className="vip-strip mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-1.5">
          <img src={IMG.gift} alt="" className="size-5" />
          <span className="text-xs text-foreground/85">امثلة الهدية</span>
          <span className="text-sm font-bold" dir="ltr">×{user.gifts}</span>
          <span className="flex-1" />
          {[0, 1, 5].map((i) => (
            <Sprite key={i} url={IMG.gifts} cols={4} rows={4} index={i} className="size-6 rounded-sm bg-foreground/15 ring-1 ring-gold/60" />
          ))}
          <ChevronLeft className="size-4 text-foreground/70" aria-hidden />
        </button>

        <div className="mt-3 flex items-center border-t border-gold/25 pt-3">
          {mine ? (
            <button type="button" onClick={onLeave} className={action}>
              <Armchair className="size-6" aria-hidden /> ترك الميك
            </button>
          ) : (
            <>
              <button type="button" onClick={onMention} aria-label={`ذكر ${user.name}`} className={action}>
                <AtSign className="size-6" aria-hidden />
              </button>
              <button
                type="button"
                onClick={onFollow}
                aria-pressed={followed}
                aria-label={followed ? "إلغاء المتابعة" : "متابعة"}
                className={cn(action, followed && "text-gold")}
              >
                {followed ? <UserCheck className="size-6" aria-hidden /> : <UserPlus className="size-6" aria-hidden />}
                <span dir="ltr">{user.fans + (followed ? 1 : 0)}</span>
              </button>
            </>
          )}
          <button type="button" onClick={onGift} aria-label="ارسال الهدايا" className={action}>
            <img src={IMG.gift} alt="" className="size-6" />
            {mine && "ارسال الهدايا"}
          </button>
        </div>
      </div>
      {manage && managing && (
        <div className="absolute inset-x-0 bottom-0 z-10 animate-sheet-up rounded-t-3xl bg-panel px-4 pb-7 pt-5" role="group" aria-label="صلاحيات صاحب الغرفة">
          <div className="flex items-center justify-between">
            <h2 className="truncate text-base font-bold">
              إدارة <bdi>{user.name}</bdi>
            </h2>
            <button type="button" onClick={() => setManaging(false)} className="text-sm text-muted-foreground">
              إغلاق
            </button>
          </div>
          <div className="mt-5 grid grid-cols-5 gap-x-1">
            <Control label={manage.micMuted ? "إلغاء الكتم" : "كتم الميك"} active={manage.micMuted} onClick={manage.onMute}>
              {manage.micMuted ? <MicOff className="size-6" aria-hidden /> : <Mic className="size-6" aria-hidden />}
            </Control>
            <Control label="إنزال من الميك" onClick={manage.onUnseat}>
              <Armchair className="size-6" aria-hidden />
            </Control>
            {manage.canManageAdmins ? (
              <Control label={manage.admin ? "إزالة المشرف" : "تعيين مشرف"} active={manage.admin} onClick={manage.onAdmin}>
                <ShieldCheck className="size-6" aria-hidden />
              </Control>
            ) : null}
            <Control label="طرد" danger onClick={() => setAsk("kick")}>
              <LogOut className="size-6" aria-hidden />
            </Control>
            <Control label="حظر" danger onClick={() => setAsk("ban")}>
              <Ban className="size-6" aria-hidden />
            </Control>
          </div>
        </div>
      )}
      {manage && ask && (
        <ConfirmDialog
          label={ask === "kick" ? "طرد من الغرفة" : "حظر من الغرفة"}
          onClose={() => setAsk(null)}
          onConfirm={ask === "kick" ? manage.onKick : manage.onBan}
        >
          {ask === "kick" ? "هل تريد طرد" : "هل تريد حظر"} <bdi>{user.name}</bdi> {ask === "kick" ? "من الغرفة؟" : "؟ لن يستطيع دخول الغرفة."}
        </ConfirmDialog>
      )}
      {reporting && (
        <div className="absolute inset-0 z-30 flex items-end bg-black/70 p-3" dir="rtl">
          <div role="dialog" aria-modal="true" aria-label="الإبلاغ عن المستخدم" className="w-full rounded-2xl bg-card p-4 text-foreground shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">الإبلاغ عن {user.name}</h3>
              <button type="button" onClick={() => setReporting(false)} className="text-sm text-muted-foreground">إلغاء</button>
            </div>
            <label className="mt-4 block text-xs text-muted-foreground" htmlFor="room-user-report-category">سبب البلاغ</label>
            <select id="room-user-report-category" value={reportCategory} onChange={(event) => setReportCategory(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-chip-border bg-surface px-3 text-sm">
              <option value="inappropriate_content">محتوى غير مناسب</option>
              <option value="harassment">إساءة أو مضايقة</option>
              <option value="spam">إزعاج أو رسائل مزعجة</option>
              <option value="impersonation">انتحال شخصية</option>
              <option value="other">سبب آخر</option>
            </select>
            <label className="mt-3 block text-xs text-muted-foreground" htmlFor="room-user-report-details">التفاصيل</label>
            <textarea id="room-user-report-details" value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={1000} rows={3} placeholder="اكتب تفاصيل البلاغ..." className="mt-1 w-full resize-none rounded-xl border border-chip-border bg-surface p-3 text-sm" />
            <button
              type="button"
              disabled={reportBusy || !reportDetails.trim()}
              onClick={async () => {
                setReportBusy(true);
                try {
                  const sent = await onReport(reportCategory, reportDetails.trim());
                  if (sent) setReporting(false);
                } finally {
                  setReportBusy(false);
                }
              }}
              className="mt-3 h-11 w-full rounded-full bg-destructive font-bold text-white disabled:opacity-50"
            >
              {reportBusy ? "جارٍ إرسال البلاغ…" : "إرسال البلاغ للإدارة"}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
