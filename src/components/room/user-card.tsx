import { Armchair, AtSign, Ban, ChevronLeft, Gem, LogOut, MapPin, MicOff, Mic, Settings, ShieldAlert, ShieldCheck, UserCheck, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { AvatarFrame, FamilyLogo } from "@/components/rooms/bits";
import { Link } from "@tanstack/react-router";
import type { ProfileCatalogAsset } from "@/lib/rooms-data";

import { FRAMED_VIP, IMG, type MemberTag } from "./data";
import { vipLevel } from "@/lib/vip-catalog";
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
  level: number;
  wealth: number;
  city: string;
  gifts: number;
  fans: number;
  family?: { id: string; name: string; badge: string | null; logo_url: string | null } | null;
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
  badge,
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
  badge?: ProfileCatalogAsset | null;
  tag: MemberTag;
  mine: boolean;
  followed: boolean;
  onClose: () => void;
  onOpenProfile: () => void;
  onGift: () => void;
  onFollow: () => void;
  onMention: () => void;
  onReport: () => void;
  onLeave: () => void;
  manage?: OwnerControls;
}) {
  const [managing, setManaging] = useState(false);
  const [ask, setAsk] = useState<null | "kick" | "ban">(null);
  const action = "flex flex-1 items-center justify-center gap-1.5 text-sm font-medium";
  return (
    <Sheet label={`ملف ${user.name}`} onClose={onClose} className="max-h-[88%] overflow-visible rounded-none bg-transparent">
      <div className="vip-card relative mt-20 rounded-t-3xl bg-cover bg-top px-4 pb-4" style={{ backgroundImage: `url(${IMG.vipCard})` }}>
        <div className="absolute inset-x-0 -top-22 mx-auto size-44">
          {user.vip >= FRAMED_VIP ? (
            <>
              <button type="button" onClick={onOpenProfile} aria-label={`فتح الملف الشخصي ${user.name}`} className="absolute start-[22%] top-[21%] aspect-square w-[56%] overflow-visible rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                <img src={user.img} alt="" className={cn("rounded-full object-cover", frame || user.vip >= FRAMED_VIP ? "absolute inset-[13%] size-[74%]" : "size-full")} />
                {frame ? <AvatarFrame asset={frame} /> : <img src={IMG.vipFrame} alt={`VIP${user.vip}`} className="absolute inset-0 size-full object-contain drop-shadow-xl" />}
              </button>
            </>
          ) : (
            <button type="button" onClick={onOpenProfile} aria-label={`فتح الملف الشخصي ${user.name}`} className="absolute start-[20%] top-[19%] block aspect-square w-[60%] overflow-visible rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
              <img src={user.img} alt="" className={cn("rounded-full object-cover ring-2 ring-gold", frame ? "absolute inset-[13%] size-[74%]" : "size-full")} />
              {frame ? <AvatarFrame asset={frame} /> : null}
            </button>
          )}
        </div>
        {!mine && (
          <button type="button" onClick={onReport} className="absolute start-4 top-3 flex items-center gap-1 text-xs text-foreground/80">
            <ShieldAlert className="size-4" aria-hidden /> ابلاغ
          </button>
        )}

        {manage && (
          <button type="button" onClick={() => setManaging(true)} className="absolute end-4 top-3 flex items-center gap-1 text-xs text-gold">
            <Settings className="size-4" aria-hidden /> إدارة
          </button>
        )}

        <div className="pt-[92px] text-center">
          <p className={cn("truncate text-lg font-bold drop-shadow-md", user.vip > 0 && "vip-name")} style={user.vip > 0 ? { backgroundImage: `linear-gradient(90deg,hsl(${vipLevel(user.vip).hue} 96% 82%),hsl(${(vipLevel(user.vip).hue + 65) % 360} 96% 72%),hsl(${(vipLevel(user.vip).hue + 135) % 360} 96% 84%),hsl(${vipLevel(user.vip).hue} 96% 82%))` } : undefined} dir="auto">{user.name}</p>
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-foreground/75">
            <span dir="ltr">UID:{user.publicId ?? user.uid}</span>
            {badge?.url && <img src={badge.url} alt={badge.name || "شارة"} title={badge.name} className="size-5 shrink-0 object-contain" />}
            {user.family && <Link to="/family/$familyId" params={{ familyId: user.family.id }} className="inline-flex items-center gap-1 text-foreground/80"><FamilyLogo url={user.family.logo_url} name={user.family.name} className="size-4 rounded-full" /><span className="max-w-20 truncate">{user.family.name}</span></Link>}
            <span className="flex items-center gap-1 text-gold">
              <MapPin className="size-3.5" aria-hidden /> {user.city}
            </span>
            <TagBadge tag={tag} className="px-2 text-[10px] leading-4" />
          </p>
        </div>

        <div className="mt-3 flex items-center justify-center gap-3 border-t border-gold/25 pt-3">
          <span className="vip-plate rounded-md px-2.5 py-1 text-xs font-black" dir="ltr">VIP{user.vip}</span>
          <span className="vip-plate rounded-md px-2.5 py-1 text-xs font-black" dir="ltr">LV.{Math.max(1, Math.min(100, Math.floor(Number(user.level) || 1)))}</span>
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
    </Sheet>
  );
}
