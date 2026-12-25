import { useState, type CSSProperties } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Cake,
  Car,
  ChevronRight,
  CircleHelp,
  DoorClosed,
  Gem,
  Gift,
  HatGlasses,
  Image,
  Megaphone,
  Percent,
  ShieldUser,
  Star,
  Type,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useGoBack } from "@/hooks/use-back";

import { ConfirmCard } from "@/components/rooms/confirm-card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuthUser } from "@/hooks/use-auth";
import { useCoinBalance } from "@/hooks/use-wallet";
import { screenHead } from "@/lib/head";
import { buyVip, fetchVip, fetchVipTierConfig, keys } from "@/lib/rooms-data";
import { daysLeft } from "@/lib/store-catalog";
import {
  VIP_DAYS,
  VIP_EFFECTS,
  VIP_EFFECT_LABEL,
  VIP_LEVELS,
  VIP_PRIVILEGES,
  checkVipPurchase,
  vipLevel,
  type VipEffect,
  type VipLevel,
  type VipPrivilegeId,
} from "@/lib/vip-catalog";

export const Route = createFileRoute("/vip")({
  validateSearch: (search: Record<string, unknown>): { level?: number } => {
    const level = Number(search["level"]);
    return Number.isInteger(level) && level >= 2 && level <= 10 ? { level } : {};
  },
  head: () => screenHead("VIP", "عشرة مستويات VIP بامتيازات تزيد مع كل مستوى، تُشترى بالعملات الذهبية."),
  component: VipPage,
});

const privilegeIcon: Record<VipPrivilegeId, LucideIcon> = {
  gift: Star,
  priority: Gem,
  birthday: Cake,
  "special-gift": Gift,
  stealth: HatGlasses,
  ride: Car,
  discount: Percent,
  "no-strangers": Ban,
  "gif-avatar": UserRound,
  "gif-cover": Image,
  "no-kick": DoorClosed,
  "no-ban": ShieldUser,
  horn: Megaphone,
  name: Type,
};

const hueStyle = (hue: number) => ({ "--vip-hue": hue }) as CSSProperties;

function EffectArt({ effect, vip }: { effect: VipEffect; vip: VipLevel }) {
  if (effect === "title") {
    return (
      <span className="vip-plate rounded-full px-3.5 py-1 text-xl font-black tracking-wide text-on-media" dir="ltr">
        VIP{vip.level}
      </span>
    );
  }
  if (effect === "frame") {
    return (
      <span className="vip-line relative grid size-[4.5rem] place-items-center rounded-full border-[5px]">
        <img src={vip.emblem} alt="" loading="lazy" className="absolute -bottom-4 size-10 object-contain" />
      </span>
    );
  }
  if (effect === "entry") {
    return (
      <span className="flex w-28 flex-col gap-2">
        <span className="vip-glow relative h-7 rounded-sm">
          <img src={vip.emblem} alt="" loading="lazy" className="absolute -top-1.5 start-0 size-10 object-contain" />
        </span>
        <span className="vip-glow h-6 rounded-sm opacity-70" />
      </span>
    );
  }
  if (effect === "card") {
    return (
      <span className="vip-panel grid h-[5.5rem] w-[5.5rem] place-items-center">
        <img src={vip.emblem} alt="" loading="lazy" className="size-16 object-contain" />
      </span>
    );
  }
  return <span className="vip-plate h-14 w-24 rounded-2xl opacity-90" />;
}

function VipPage() {
  const goBack = useGoBack();
  const { level = 1 } = Route.useSearch();
  const vip = vipLevel(level);
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const balance = useCoinBalance();
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const mine = useQuery({ queryKey: keys.vip(userId), queryFn: () => fetchVip(userId), enabled: !!user });
  const tierConfig = useQuery({ queryKey: ["vip-tier-config", vip.level], queryFn: () => fetchVipTierConfig(vip.level), staleTime: 60_000 });
  const currentLevel = mine.data?.level ?? 0;
  const price = tierConfig.data?.price ?? vip.price;
  const durationDays = tierConfig.data?.durationDays ?? VIP_DAYS;
  const toWallet = { label: "شحن", onClick: () => void navigate({ to: "/wallet", search: {} }) };
  const short = () => toast.error("رصيد العملات غير كافٍ", { action: toWallet });
  const lower = () => toast(`لديك VIP${currentLevel} ساري، اختر مستواك أو مستوى أعلى`);

  const purchase = useMutation({
    mutationFn: () => buyVip(vip.level),
    onSuccess: () => toast(`تم تفعيل VIP${vip.level} لمدة ${durationDays} يوما`),
    onError: (err) => {
      const message = err instanceof Error ? err.message : "";
      if (message.includes("insufficient coins") || message.includes("رصيد غير كاف")) return short();
      if (message.includes("lower level") || message.includes("مستوى أقل")) return lower();
      if (message.includes("مستوى VIP غير متاح") || message.includes("مستوى VIP غير صحيح")) return toast.error("هذا المستوى غير متاح للشراء حاليًا");
      return toast.error("تعذّر الشراء، حاول مرة أخرى");
    },
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["wallet"] }), queryClient.invalidateQueries({ queryKey: ["vip"] })]),
  });

  const buy = () => {
    if (!user) return toast("سجّل الدخول أولًا للشراء", { action: { label: "دخول", onClick: () => void navigate({ to: "/auth" }) } });
    if (vip.level > 6) return toast.error("شراء VIP متاح حاليًا للمستويات من 1 إلى 6 فقط");
    if (mine.isPending || tierConfig.isPending) return toast("جارٍ تحميل بيانات VIP، حاول بعد لحظة");
    if (tierConfig.isError) return toast.error("تعذّر تحميل أسعار VIP من الخادم");
    const check = checkVipPurchase(balance, vip.level, currentLevel, price);
    if (check === "lower") return lower();
    if (check === "short") return short();
    return setConfirmOpen(true);
  };

  const owned = currentLevel === vip.level && mine.data ? daysLeft(mine.data.expires_at, Date.now()) : 0;

  return (
    <div className="min-h-dvh bg-stage" style={hueStyle(vip.hue)}>
      <main className="vip-stage relative mx-auto min-h-dvh w-full max-w-[480px] overflow-hidden pb-[calc(env(safe-area-inset-bottom)+2rem)] font-sans text-on-media">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <h1 className="text-xl font-bold" dir="ltr">
            VIP
          </h1>
          <button type="button" onClick={() => setHelpOpen(true)} aria-label="شرح مستويات VIP" className="grid size-9 place-items-center justify-self-end">
            <CircleHelp className="size-6" />
          </button>
        </header>

        <nav className="no-scrollbar mt-3 flex items-center gap-1 overflow-x-auto px-3 pb-1" aria-label="مستويات VIP">
          {VIP_LEVELS.map((v) => {
            const active = v.level === vip.level;
            return (
              <Link
                key={v.level}
                to="/vip"
                search={v.level === 1 ? {} : { level: v.level }}
                replace
                aria-current={active ? "page" : undefined}
                style={hueStyle(v.hue)}
                dir="ltr"
                className={`shrink-0 rounded-full px-3.5 py-1 text-lg font-black tracking-wide ${active ? "vip-plate text-on-media" : "vip-ink"}`}
              >
                VIP{v.level}
              </Link>
            );
          })}
        </nav>

        <section className="flex flex-col items-center px-4 pt-2" aria-label={`VIP${vip.level}`}>
          <img src={vip.emblem} alt={`شارة VIP${vip.level}`} className="aspect-square w-[72%] object-contain drop-shadow-[0_10px_24px_oklch(0_0_0/0.6)]" />
          <button type="button" onClick={buy} disabled={purchase.isPending || vip.level > 6} className="vip-plate mt-2 h-14 w-[62%] rounded-full text-2xl font-bold text-gold disabled:opacity-60">
            {vip.level > 6 ? "غير متاح حاليًا" : "شراء بالذهب"}
          </button>
          <p className="mt-3 text-base text-gold">
            {price.toLocaleString("en-US")} كونز/{durationDays}يوما
          </p>
          {owned > 0 ? <p className="mt-1 text-sm text-on-media/80">عضويتك سارية · باقي {owned} يوما</p> : null}
        </section>

        <section className="mt-8 px-3" aria-labelledby="vip-effects">
          <div className="vip-glow h-[3px]" aria-hidden="true" />
          <h2 id="vip-effects" className="mt-5 text-center text-xl font-bold text-gold">
            ❦ تأثير الامتياز ❦
          </h2>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-2 gap-y-6">
            {VIP_EFFECTS.map((effect) => (
              <li key={effect} className="flex w-[31%] flex-col items-center gap-3">
                <span className="grid h-24 place-items-center">
                  <EffectArt effect={effect} vip={vip} />
                </span>
                <span className="text-center text-sm">{VIP_EFFECT_LABEL[effect]}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="vip-panel mx-3 mt-8 rounded-3xl px-2 pb-6 pt-5" aria-labelledby="vip-more">
          <h2 id="vip-more" className="text-center text-xl font-bold text-gold">
            ❦ المزيد من الامتيازات ❦
          </h2>
          <ul className="mt-5 grid grid-cols-3 gap-y-5">
            {VIP_PRIVILEGES.map((p) => {
              const Icon = privilegeIcon[p.id];
              const open = p.from <= vip.level;
              return (
                <li key={p.id} className="flex flex-col items-center gap-2 px-1" aria-label={`${p.label}${open ? "" : ` — من VIP${p.from}`}`}>
                  <span className={`grid size-16 place-items-center rounded-full ${open ? "vip-coin-on" : "vip-coin"}`}>
                    <Icon className="size-8" strokeWidth={2.2} />
                  </span>
                  <span className={`text-center text-[13px] leading-5 ${open ? "text-gold" : "text-on-media/85"}`}>{p.label}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
          <DialogContent className="max-h-[85dvh] w-[min(calc(100vw-2rem),24rem)] max-w-none gap-0 overflow-y-auto rounded-3xl border-2 border-gold bg-sheet p-4 text-on-media">
            <DialogTitle className="btn-gold mx-auto -mt-1 rounded-full px-6 py-1.5 text-lg">مستوي الأستقراطية</DialogTitle>
            <DialogDescription className="mt-4 text-[15px] leading-7 text-on-media">
              VIP هو رمز للكرامة، ويُقسّم إلى 10 مستويات: VIP1، VIP2، VIP3، VIP4، VIP5، VIP6، VIP7، VIP8، VIP9، VIP10 عند وصول رصيدك الشهري إلى عدد معين من
              العملات، سيتم ترقية المستوى فورًا.
            </DialogDescription>
            <p className="mt-3 text-center text-lg text-gold" dir="ltr">
              VIP
            </p>
            <table className="mt-2 w-full overflow-hidden rounded-2xl border border-on-media/30 text-center text-[15px]">
              <thead>
                <tr>
                  <th className="py-2.5 font-normal">درجة</th>
                  <th className="py-2.5 font-normal">سعر الكونز</th>
                  <th className="py-2.5 font-normal">سعر التوفير</th>
                </tr>
              </thead>
              <tbody>
                {VIP_LEVELS.map((v) => (
                  <tr key={v.level} className="odd:bg-sheet-row">
                    <td className="py-2" dir="ltr">
                      VIP{v.level}
                    </td>
                    <td className="py-2">{v.price}</td>
                    <td className="py-2">{v.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3 className="mt-4 text-center text-xl font-bold text-gold">مستوي الأستقراطية</h3>
            <p className="mt-2 text-[15px] leading-7">
              سيتم الحصول على الامتيازات المقابلة على الفور عندما يتم تحقيق النبلاء في الشهر ، وستصبح مكافآت الامتياز الجديدة سارية المفعول.
            </p>
          </DialogContent>
        </Dialog>

        <ConfirmCard
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          message={
            <>
              هل تؤكد استهلاك {price.toLocaleString("en-US")} لشراء <span dir="ltr">VIP{vip.level}</span>؟
            </>
          }
          note={<>المدة {durationDays} يوما{owned > 0 ? " تُضاف إلى عضويتك الحالية" : ""}.</>}
          confirmLabel="تاكيد الشراء"
          onConfirm={() => purchase.mutate()}
        />
      </main>
    </div>
  );
}
