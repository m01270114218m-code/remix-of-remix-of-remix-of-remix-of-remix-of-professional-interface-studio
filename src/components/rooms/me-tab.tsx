import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Copy, LogIn } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import diamond from "@/assets/diamond.webp";
import defaultAvatar from "@/assets/avatar.jpg.asset.json";
import { useIsAdmin } from "@/hooks/use-admin";
import { useAuthUser } from "@/hooks/use-auth";
import { useCoinBalance, useFrame } from "@/hooks/use-wallet";
import { DAILY_WAIT_MS, dailyAvailable, fetchAgent, fetchDaily, fetchDiamondBalance, fetchIsBanned, fetchMyAgency, fetchMyRechargeAgency, fetchProfile, fetchSentGiftWealth, fetchUserFollowersCount, fetchUserFollowingCount, keys } from "@/lib/rooms-data";
import { AvatarFrame, UserBadges, UserDisplayName } from "./bits";
import { DailyDialog } from "./daily-dialog";
import { icon3d } from "./icons3d";

const shortcutClass = "flex w-full flex-col items-center gap-1.5";
const compactCount = (value: number | string | null | undefined) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value ?? 0));

function Shortcut({ label, icon }: { label: string; icon: string }) {
  return (
    <>
      <img src={icon} alt="" className="size-14 object-contain drop-shadow-md" />
      <span className="whitespace-nowrap text-[13px] text-on-media">{label}</span>
    </>
  );
}

const rowClass = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-start";

function RowBody({ label, icon }: { label: string; icon: string }) {
  return (
    <>
      <img src={icon} alt="" className="size-8 object-contain drop-shadow" />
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
  const showDaily = user ? ((daily.isSuccess || daily.isError) && now !== null && dailyAvailable(lastDaily, now)) : !loading;

  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId), enabled: !!user });
  const following = useQuery({ queryKey: keys.userFollowing(userId), queryFn: () => fetchUserFollowingCount(userId), enabled: !!user, refetchInterval: 30_000 });
  const fans = useQuery({ queryKey: ["profile-followers-count", userId], queryFn: () => fetchUserFollowersCount(userId), enabled: !!user, refetchInterval: 30_000 });
  const wealth = useQuery({ queryKey: ["wealth-sent", userId], queryFn: () => fetchSentGiftWealth(userId), enabled: !!user, refetchInterval: 30_000 });
  const diamonds = useQuery({ queryKey: ["wallet-diamonds", userId], queryFn: () => fetchDiamondBalance(userId), enabled: !!user, refetchInterval: 30_000 });

  const { isAdmin } = useIsAdmin();
  const banned = useQuery({ queryKey: keys.isBanned(userId), queryFn: () => fetchIsBanned(userId), enabled: !!user });
  // «وكالتي» and «وكيل الشحن» appear only once a manager has activated the account for them.
  // Re-check manager-assigned roles while the Me page stays open. This makes newly
  // approved agency membership and recharge-agent activation appear without logout.
  const myAgency = useQuery({
    queryKey: keys.myAgency(userId),
    queryFn: () => fetchMyAgency(userId),
    enabled: !!user,
    staleTime: 0,
    refetchInterval: user ? 10_000 : false,
    refetchOnWindowFocus: true,
  });
  const agent = useQuery({
    queryKey: keys.agent(userId),
    queryFn: () => fetchAgent(userId),
    enabled: !!user,
    staleTime: 0,
    refetchInterval: user ? 10_000 : false,
    refetchOnWindowFocus: true,
  });
  const rechargeAgency = useQuery({
    queryKey: keys.myRechargeAgency(userId),
    queryFn: () => fetchMyRechargeAgency(userId),
    enabled: !!user,
    staleTime: 0,
    refetchInterval: user ? 10_000 : false,
    refetchOnWindowFocus: true,
  });

  const name = user ? (profile.data?.display_name ?? profile.data?.name ?? user.email?.split("@")[0] ?? "مستخدم") : "زائر";
  // The legacy public.profiles table exposes the public numeric account ID as uid.
  const uid = profile.data?.uid;
  const vipLevel = profile.data?.vip_until && new Date(profile.data.vip_until).getTime() > Date.now() ? Number(profile.data.vip ?? 0) : 0;

  const avatar = (
    <span className="relative block">
      <img src={profile.data?.avatar_url || profile.data?.avatar || defaultAvatar.url} alt="" referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = defaultAvatar.url; }} className="size-[4.75rem] rounded-full object-cover shadow-md ring-2 ring-surface" />
      <AvatarFrame asset={frame} />
    </span>
  );

  return (
    <div className="px-3 pt-[calc(env(safe-area-inset-top)+2.25rem)]">
      <div className="flex items-center justify-end gap-2" dir="ltr">
        <Link to="/settings" aria-label="الإعدادات" className="grid size-9 place-items-center drop-shadow">
          <img src={icon3d.settings} alt="" className="size-7 object-contain" />
        </Link>
{showDaily ? (
        <button
          type="button"
          onClick={() => setDailyOpen(true)}
          className="flex h-8 items-center gap-1.5 rounded-full border border-gold bg-teal-deep px-3.5 text-sm font-bold text-gold-light shadow"
          dir="rtl"
        >
          <img src={icon3d.tasks} alt="" className="size-5 object-contain" />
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
            <Link to="/profile/$userId" params={{ userId }} className="block min-w-0">
              <UserDisplayName name={name} vip={0} className="text-start text-xl" />
            </Link>
          ) : (
            <>
              <p className="truncate text-lg font-bold text-ink">{name}</p>
              <p className="text-sm text-ink-soft">سجّل الدخول لتظهر بياناتك</p>
            </>
          )}
          {user ? (
            <div className="mt-1 flex flex-col items-start gap-1.5">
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
              <UserBadges userId={userId} vip={vipLevel} level={Number(profile.data?.level ?? 0)} />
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
          { label: "معجب", value: fans.data ?? 0 },
          { label: "ثروة السحر", value: wealth.data ?? 0 },
        ].map((s) => (
          <div key={s.label} className="flex flex-col-reverse">
            <dt className="text-sm text-ink-soft">{s.label}</dt>
            <dd className="text-xl text-ink">{compactCount(s.value)}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-5" aria-label="المحفظة">
        <h2 className="mb-2 px-1 text-sm font-bold text-teal">المحفظة</h2>
        <div className="grid grid-cols-2 gap-2.5">
        <Link to="/wallet" search={{}} className="frame-gold relative rounded-xl p-[2px] shadow-[var(--shadow-card)]">
          <span className="absolute end-0 top-0 rounded-ee-lg rounded-ss-xl bg-badge-red px-2 py-0.5 text-[11px] text-on-media">اشحن لأول مرة</span>
          <span className="flex items-center gap-2 rounded-[10px] bg-linear-to-bl from-wallet-coin to-surface px-3 py-2.5">
            <img src={coin} alt="" className="size-12 object-contain drop-shadow" />
            <span className="text-start">
              <span className="block text-base font-bold text-gold-brown">عملة</span>
              <span className="flex items-center gap-1 text-sm font-bold text-gold-deep">
                <img src={coin} alt="" className="size-4 object-contain" />
                {compactCount(coinBalance)}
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
                <img src={diamond} alt="" className="size-4 object-contain" />{compactCount(diamonds.data ?? 0)}
              </span>
            </span>
          </span>
        </Link>
        </div>
      </section>

      <section className="frame-gold mt-3 rounded-2xl p-[2.5px] shadow-[var(--shadow-card)]" aria-label="الاختصارات">
        <ul className="panel-pattern grid grid-cols-4 gap-y-3 rounded-[14px] px-1 py-3.5">
          <li>
            <button
              type="button"
              onClick={() => toast("قريبًا")}
              className="mx-auto flex min-h-[5.25rem] w-[4.65rem] flex-col items-center justify-center gap-1 rounded-2xl border border-amber-300/80 bg-gradient-to-b from-[#fff0b8] via-[#e8b84e] to-[#9b5b16] px-1.5 py-2 shadow-[0_3px_10px_rgba(120,72,12,.28)] ring-1 ring-inset ring-white/60 active:scale-95"
              aria-label="VIP قريبًا"
            >
              <img src={icon3d.vip} alt="" className="size-12 object-contain drop-shadow-[0_2px_3px_rgba(70,35,0,.5)]" />
              <span className="text-[13px] font-black tracking-wide text-[#57300a] drop-shadow-[0_1px_0_rgba(255,255,255,.45)]">VIP</span>
            </button>
          </li>
          <li>
            <Link to="/store" search={{}} className={shortcutClass}>
              <Shortcut label="متجر" icon={icon3d.store} />
            </Link>
          </li>
          <li>
            <Link to="/bag" search={{}} className={shortcutClass}>
              <Shortcut label="الحقيبة" icon={icon3d.bag} />
            </Link>
          </li>
          <li>
            <Link to="/tasks" className={shortcutClass}>
              <Shortcut label="مهمة" icon={icon3d.tasks} />
            </Link>
          </li>
          <li>
            <Link to="/medals" search={{}} className={shortcutClass}>
              <Shortcut label="ميدالية" icon={icon3d.medal} />
            </Link>
          </li>
          <li>
            <Link to="/family" className={shortcutClass}>
              <Shortcut label="العائلة" icon={icon3d.family} />
            </Link>
          </li>
          <li>
            <Link to="/cp" className={shortcutClass}>
              <Shortcut label="المنزل CP" icon={icon3d.cp} />
            </Link>
          </li>
          <li>
            <Link to="/wealth" className={shortcutClass}>
              <Shortcut label="مستوى الثروة" icon={icon3d.wealth} />
            </Link>
          </li>
          {user && myAgency.data ? (
            <li>
              <Link to="/agency" className={shortcutClass}>
                <Shortcut label="وكالتي" icon={icon3d.agency} />
              </Link>
            </li>
          ) : null}
          {user && (agent.data?.active || rechargeAgency.data) ? (
            <li>
              <Link to="/agent" className={shortcutClass}>
                <Shortcut label={rechargeAgency.data && !agent.data?.active ? "وكالة الشحن" : "وكيل الشحن"} icon={icon3d.agent} />
              </Link>
            </li>
          ) : null}
        </ul>
      </section>

      <section className="mt-3 rounded-2xl bg-surface shadow-sm" aria-label="السجلات">
        {user && myAgency.data ? (
          <Link to="/records/host" className={rowClass}>
            <RowBody label="بيانات المضيفين" icon={icon3d.host} />
          </Link>
        ) : null}
        <Link to="/records/rewards" search={{}} className={rowClass}>
          <RowBody label="سجل المكافأة & أدوات" icon={icon3d.rewards} />
        </Link>
        <Link to="/records/games" search={{}} className={rowClass}>
          <RowBody label="سجلات التحدي & الألعاب" icon={icon3d.games} />
        </Link>
      </section>
      <section className="mt-2.5 rounded-2xl bg-surface shadow-sm" aria-label="المساعدة">
        {isAdmin ? (
          <Link to="/admin" search={{}} className={rowClass}>
            <RowBody label="لوحة المدير" icon={icon3d.admin} />
          </Link>
        ) : null}
        <Link to="/settings/feedback" className={rowClass}>
          <RowBody label="الاقتراحات" icon={icon3d.feedback} />
        </Link>
      </section>

      <DailyDialog open={dailyOpen} onOpenChange={setDailyOpen} />
    </div>
  );
}
