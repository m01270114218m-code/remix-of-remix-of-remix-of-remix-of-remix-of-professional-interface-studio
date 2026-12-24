import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CalendarCheck,
  ChevronLeft,
  ClipboardList,
  Copy,
  Crown,
  Gift,
  HeartHandshake,
  LogIn,
  Medal,
  MessageSquarePlus,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import diamond from "@/assets/diamond.webp";
import mask from "@/assets/mask.webp";
import { useIsAdmin } from "@/hooks/use-admin";
import { useAuthUser } from "@/hooks/use-auth";
import { useCoinBalance, useFrame } from "@/hooks/use-wallet";
import { DAILY_WAIT_MS, dailyAvailable, fetchDaily, fetchFollowingCount, fetchIsBanned, fetchProfile, fetchProfileStats, keys } from "@/lib/rooms-data";
import { AvatarFrame, UserBadges } from "./bits";
import { DailyDialog } from "./daily-dialog";

const shortcuts: { label: string; icon: LucideIcon; tone: string }[] = [
  { label: "VIP", icon: Crown, tone: "bg-tile-violet" },
  { label: "متجر", icon: Store, tone: "bg-tile-teal" },
  { label: "الحقيبة", icon: ShoppingCart, tone: "bg-tile-red" },
  { label: "مهمة", icon: CalendarCheck, tone: "bg-tile-blue" },
  { label: "ميدالية", icon: Medal, tone: "bg-tile-teal" },
  { label: "العائلة", icon: Users, tone: "bg-tile-blue" },
  { label: "المنزل CP", icon: HeartHandshake, tone: "bg-tile-pink" },
  { label: "مستوى الثروة", icon: Star, tone: "bg-tile-amber" },
];

const soon = (label: string) => toast(`«${label}» ستتوفر قريبًا`);

const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-start";

function RowBody({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <>
      <span className="grid size-7 place-items-center rounded-lg bg-teal text-on-media">
        <Icon className="size-4" />
      </span>
      <span className="truncate text-base text-teal">{label}</span>
      <ChevronLeft className="size-5 text-teal" strokeWidth={2.5} />
    </>
  );
}

export function MeTab() {
  const { user, loading } = useAuthUser();
  const coinBalance = useCoinBalance();
  const frame = useFrame(user?.id);
  const userId = user?.id ?? "";
  const [dailyOpen, setDailyOpen] = useState(false);

  // The daily sign-in button hides once today's sign-in is done and comes back 24 hours later.
  const daily = useQuery({ queryKey: keys.daily(userId), queryFn: () => fetchDaily(userId), enabled: !!user });
  const lastDaily = daily.data?.last_at ?? null;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    if (!lastDaily) return;
    const wait = new Date(lastDaily).getTime() + DAILY_WAIT_MS - Date.now();
    if (wait <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), wait);
    return () => clearTimeout(timer);
  }, [lastDaily]);
  const showDaily = user ? daily.isSuccess && now !== null && dailyAvailable(lastDaily, now) : !loading;

  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId), enabled: !!user });
  const stats = useQuery({ queryKey: keys.stats(userId), queryFn: () => fetchProfileStats(userId), enabled: !!user });
  const following = useQuery({ queryKey: keys.followingCount(userId), queryFn: () => fetchFollowingCount(userId), enabled: !!user });

  const { isAdmin } = useIsAdmin();
  const banned = useQuery({ queryKey: keys.isBanned(userId), queryFn: () => fetchIsBanned(userId), enabled: !!user });

  const name = user ? (profile.data?.display_name ?? "…") : "زائر";
  const uid = profile.data?.public_id;

  const avatar = (
    <span className="relative block">
      <img src={profile.data?.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-[4.75rem] rounded-full object-cover shadow-md ring-2 ring-surface" />
      <AvatarFrame src={frame} />
    </span>
  );

  return (
    <div className="px-3 pt-[calc(env(safe-area-inset-top)+2.25rem)]">
      <div className="flex items-center justify-end gap-2" dir="ltr">
        <Link to="/settings" aria-label="الإعدادات" className="btn-gold grid size-8 place-items-center rounded-full">
          <Settings className="size-[18px]" />
        </Link>
{showDaily ? (
        <button
          type="button"
          onClick={() => setDailyOpen(true)}
          className="flex h-8 items-center gap-1.5 rounded-full border border-gold bg-teal-deep px-3.5 text-sm font-bold text-gold-light shadow"
          dir="rtl"
        >
          <CalendarCheck className="size-4" />
          تسجيل الدخول
        </button>
        ) : null}
        {!loading && !user ? (
          <Link to="/auth" className="flex h-8 items-center gap-1.5 rounded-full border border-gold bg-teal-deep px-3.5 text-sm font-bold text-gold-light shadow" dir="rtl">
            <LogIn className="size-4" />
            دخول الحساب
          </Link>
        ) : null}
        <span className="flex-1" />
      </div>

      <section className={`flex items-center ${frame ? "mt-6 gap-8 ps-5" : "mt-3 gap-5 ps-2"}`} aria-label="حسابي">
        {user ? (
          <Link to="/profile/$userId" params={{ userId }} className="shrink-0" aria-label="فتح الملف الشخصي">
            {avatar}
          </Link>
        ) : (
          <span className="shrink-0">{avatar}</span>
        )}
        <div className="min-w-0 flex-1">
          {user ? (
            <Link to="/profile/$userId" params={{ userId }} className="block truncate text-xl font-bold text-ink">
              {name}
            </Link>
          ) : (
            <>
              <p className="truncate text-lg font-bold text-ink">{name}</p>
              <p className="text-sm text-ink-soft">سجّل الدخول لتظهر بياناتك</p>
            </>
          )}
          {user ? (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5">
              {uid ? (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(String(uid));
                    toast("تم نسخ المعرّف");
                  }}
                  className="flex items-center gap-1 text-sm font-light tracking-wide text-ink-soft/80"
                  aria-label="نسخ المعرّف"
                  dir="ltr"
                >
                  <Copy className="size-3.5" />
                  UID:{uid}
                </button>
              ) : null}
              <UserBadges />
            </div>
          ) : null}
        </div>
      </section>

      {banned.data ? (
        <p role="status" className="mt-3 rounded-xl bg-badge-red/15 px-3.5 py-2.5 text-sm text-destructive">
          تم حظر حسابك من نشر اللحظات وإنشاء الغرف.
        </p>
      ) : null}

      <dl className="mt-5 grid grid-cols-3 text-center">
        {[
          { label: "تعلق", value: following.data ?? 0 },
          { label: "معجب", value: stats.data?.likes ?? 0 },
          { label: "ثروة السحر", value: 0 },
        ].map((s) => (
          <div key={s.label} className="flex flex-col-reverse">
            <dt className="text-sm text-ink-soft">{s.label}</dt>
            <dd className="text-xl text-ink">{s.value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-3 grid grid-cols-2 gap-2.5" aria-label="المحفظة">
        <Link to="/wallet" search={{}} className="frame-gold relative rounded-xl p-[2px] shadow-[var(--shadow-card)]">
          <span className="absolute end-0 top-0 rounded-ee-lg rounded-ss-xl bg-badge-red px-2 py-0.5 text-[11px] text-on-media">اشحن لأول مرة</span>
          <span className="flex items-center gap-2 rounded-[10px] bg-linear-to-bl from-wallet-coin to-surface px-3 py-2.5">
            <img src={coin} alt="" className="size-12 object-contain drop-shadow" />
            <span className="text-start">
              <span className="block text-base font-bold text-gold-brown">عملة</span>
              <span className="flex items-center gap-1 text-sm font-bold text-gold-deep">
                <img src={coin} alt="" className="size-4 object-contain" />
                {coinBalance}
              </span>
            </span>
          </span>
        </Link>
        <Link to="/wallet" search={{ tab: "diamond" }} className="frame-gold rounded-xl p-[2px] shadow-[var(--shadow-card)]">
          <span className="flex items-center gap-2 rounded-[10px] bg-linear-to-bl from-wallet-gem to-surface px-3 py-2.5">
            <img src={diamond} alt="" className="size-12 object-contain drop-shadow" />
            <span className="text-start">
              <span className="block text-base font-bold text-gem">ألماس</span>
              <span className="flex items-center gap-1 text-sm font-bold text-gem">
                <img src={diamond} alt="" className="size-4 object-contain" />0
              </span>
            </span>
          </span>
        </Link>
      </section>

      <section className="frame-gold mt-3 rounded-2xl p-[2.5px] shadow-[var(--shadow-card)]" aria-label="الاختصارات">
        <ul className="panel-pattern grid grid-cols-4 gap-y-3 rounded-[14px] px-1 py-3.5">
          {shortcuts.map(({ label, icon: Icon, tone }) => {
            const tile = (
              <>
                <span className="frame-gold rounded-2xl p-[2.5px] shadow-md">
                  <span className={`tile-gloss grid size-12 place-items-center rounded-[13px] text-gold-light ${tone}`}>
                    <Icon className="size-6" strokeWidth={2.4} />
                  </span>
                </span>
                <span className="whitespace-nowrap text-[13px] text-on-media">{label}</span>
              </>
            );
            const className = "flex w-full flex-col items-center gap-1.5";
            return (
              <li key={label}>
                {label === "متجر" ? (
                  <Link to="/store" search={{}} className={className}>
                    {tile}
                  </Link>
                ) : label === "الحقيبة" ? (
                  <Link to="/bag" search={{}} className={className}>
                    {tile}
                  </Link>
                ) : label === "VIP" ? (
                  <Link to="/vip" search={{}} className={className}>
                    {tile}
                  </Link>
                ) : label === "مهمة" ? (
                  <Link to="/tasks" className={className}>
                    {tile}
                  </Link>
                ) : label === "العائلة" ? (
                  <Link to="/family" search={{}} className={className}>
                    {tile}
                  </Link>
                ) : label === "المنزل CP" ? (
                  <Link to="/cp" className={className}>
                    {tile}
                  </Link>
                ) : label === "مستوى الثروة" ? (
                  <Link to="/wealth" className={className}>
                    {tile}
                  </Link>
                ) : (
                  <button type="button" onClick={() => soon(label)} className={className}>
                    {tile}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-3 rounded-2xl bg-surface shadow-sm" aria-label="السجلات">
        <Link to="/records/host" className={rowClass}>
          <RowBody label="بيانات المضيفين" icon={BarChart3} />
        </Link>
        <Link to="/records/rewards" search={{}} className={rowClass}>
          <RowBody label="سجل المكافأة & أدوات" icon={Gift} />
        </Link>
        <Link to="/records/games" search={{}} className={rowClass}>
          <RowBody label="سجلات التحدي & الألعاب" icon={ClipboardList} />
        </Link>
      </section>
      <section className="mt-2.5 rounded-2xl bg-surface shadow-sm" aria-label="المساعدة">
        {isAdmin ? (
          <Link to="/admin" search={{}} className={rowClass}>
            <RowBody label="لوحة المدير" icon={ShieldCheck} />
          </Link>
        ) : null}
        <Link to="/settings/feedback" className={rowClass}>
          <RowBody label="الاقتراحات" icon={MessageSquarePlus} />
        </Link>
      </section>

      <DailyDialog open={dailyOpen} onOpenChange={setDailyOpen} />
    </div>
  );
}
