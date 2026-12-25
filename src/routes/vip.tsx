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
  return (
    <main className="flex min-h-dvh items-center justify-center bg-stage px-6 text-center text-ink">
      <section className="w-full max-w-sm rounded-3xl border border-border bg-surface p-6 shadow-xl">
        <h1 className="text-xl font-black">قسم VIP تحت التطوير</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">تم إيقاف القسم مؤقتًا، ولا يمكن فتحه أو شراء أو تفعيل أي امتيازات منه حتى اكتمال التطوير.</p>
        <Link to="/" search={{ tab: "me" }} className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">العودة للتطبيق</Link>
      </section>
    </main>
  );
}
