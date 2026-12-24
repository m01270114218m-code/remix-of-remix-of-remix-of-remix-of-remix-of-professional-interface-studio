import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import coin from "@/assets/coin.webp";
import mask from "@/assets/mask.webp";
import { RecordsEmpty, RecordsScreen } from "@/components/rooms/records-screen";
import { AdminAgencies, AdminAgents, AdminEvents } from "@/components/rooms/admin-panels";
import { AdminAssets } from "@/components/rooms/admin-assets";
import { AdminUsers } from "@/components/rooms/admin-users";
import { icon3d } from "@/components/rooms/icons3d";
import { ConfirmCard } from "@/components/rooms/confirm-card";
import { useIsAdmin } from "@/hooks/use-admin";
import { RECHARGE_STATUS_LABEL, asRechargeStatus, formatEgp, priceForCoins } from "@/lib/wallet-catalog";
import { decideRecharge, deleteRoom, fetchAllRecharges, fetchAllSuggestions, fetchBans, fetchRooms, keys, timeAgo, unbanUser } from "@/lib/rooms-data";

type Tab = "recharge" | "rooms" | "bans" | "agencies" | "agents" | "events" | "assets" | "users";

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const tab = search["tab"];
    return tab === "recharge" || tab === "rooms" || tab === "bans" || tab === "agencies" || tab === "agents" || tab === "events" || tab === "assets" || tab === "users" ? { tab } : {};
  },
  head: () => ({
    meta: [{ title: "لوحة المدير — غرف الصوت" }, { name: "description", content: "إدارة الوكالات ووكلاء الشحن والفعاليات والشحن والغرف والحسابات." }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

const tabs: { label: string; icon: string; tab?: Tab }[] = [
  { label: "الوكالات", icon: icon3d.agency, tab: "agencies" },
  { label: "وكلاء الشحن", icon: icon3d.agent, tab: "agents" },
  { label: "الشحن", icon: icon3d.coin, tab: "recharge" },
  { label: "الفعاليات", icon: icon3d.announce, tab: "events" },
  { label: "الأصول والهدايا", icon: icon3d.bag, tab: "assets" },
  { label: "إدارة الحسابات", icon: icon3d.admin, tab: "users" },
  { label: "الاقتراحات", icon: icon3d.feedback },
  { label: "الغرف", icon: icon3d.host, tab: "rooms" },
  { label: "المحظورون", icon: icon3d.block, tab: "bans" },
];

const failed = () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى");
const loadingText = <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
const errorText = (
  <p role="alert" className="py-10 text-center text-sm text-destructive">
    تعذّر التحميل، أعد المحاولة لاحقًا.
  </p>
);

function AdminPage() {
  const { tab } = Route.useSearch();
  const { isAdmin, loading } = useIsAdmin();

  return (
    <RecordsScreen title="لوحة المدير">
      {loading ? (
        loadingText
      ) : !isAdmin ? (
        <RecordsEmpty text="هذه الصفحة للمدير فقط" />
      ) : (
        <>
          <nav className="mt-4 grid grid-cols-4 gap-2 px-3 text-center" aria-label="أقسام لوحة المدير">
            {tabs.map((t) => (
              <Link
                key={t.label}
                to="/admin"
                search={t.tab ? { tab: t.tab } : {}}
                replace
                aria-current={t.tab === tab ? "page" : undefined}
                className={`flex flex-col items-center gap-1 rounded-2xl py-2 text-xs ${t.tab === tab ? "bg-mint font-bold ring-2 ring-gold" : "bg-page"}`}
              >
                <img src={t.icon} alt="" className="size-10 object-contain" />
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="px-3.5 pt-3">
            {tab === "assets" ? (
              <AdminAssets />
            ) : tab === "users" ? (
              <AdminUsers />
            ) : tab === "agencies" ? (
              <AdminAgencies />
            ) : tab === "agents" ? (
              <AdminAgents />
            ) : tab === "events" ? (
              <AdminEvents />
            ) : tab === "recharge" ? (
              <Recharges />
            ) : tab === "rooms" ? (
              <Rooms />
            ) : tab === "bans" ? (
              <Bans />
            ) : (
              <Suggestions />
            )}
          </div>
        </>
      )}
    </RecordsScreen>
  );
}

function Suggestions() {
  const list = useQuery({ queryKey: keys.allSuggestions, queryFn: fetchAllSuggestions });
  const now = Date.now();
  if (list.isPending) return loadingText;
  if (list.isError) return errorText;
  if (list.data.length === 0) return <RecordsEmpty text="لا توجد اقتراحات بعد" />;

  return (
    <ul className="space-y-2">
      {list.data.map((s) => (
        <li key={s.id} className="rounded-xl bg-page px-3.5 py-3">
          <p className="whitespace-pre-wrap break-words text-[15px] leading-6">{s.body}</p>
          <p className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs text-ink-soft">
            <Link to="/profile/$userId" params={{ userId: s.user_id }} className="truncate text-teal">
              {s.sender?.display_name ?? "مستخدم"}
              {s.sender ? <span dir="ltr"> · UID:{s.sender.public_id}</span> : null}
            </Link>
            <span>{timeAgo(s.created_at, now)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function Rooms() {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const list = useQuery({ queryKey: keys.rooms, queryFn: fetchRooms });
  const remove = useMutation({
    mutationFn: (roomId: string) => deleteRoom(roomId),
    onSuccess: async () => {
      toast("تم حذف الغرفة");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.rooms }),
        queryClient.invalidateQueries({ queryKey: ["my-room"] }),
        queryClient.invalidateQueries({ queryKey: ["following"] }),
        queryClient.invalidateQueries({ queryKey: ["following-count"] }),
      ]);
    },
    onError: failed,
  });

  if (list.isPending) return loadingText;
  if (list.isError) return errorText;
  const rooms = list.data ?? [];
  if (rooms.length === 0) return <RecordsEmpty text="لا توجد غرف بعد" />;

  return (
    <>
      <ul className="space-y-2">
        {rooms.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-page px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold">{r.name}</p>
              <p className="truncate text-xs text-ink-soft">
                <span dir="ltr">ID:{r.public_id}</span> · {r.owner?.display_name ?? "مستخدم"}
              </p>
            </div>
            <button
              type="button"
              aria-label={`حذف غرفة ${r.name}`}
              onClick={() => setTarget({ id: r.id, name: r.name })}
              className="grid size-9 place-items-center rounded-full text-destructive"
            >
              <Trash2 className="size-[18px]" />
            </button>
          </li>
        ))}
      </ul>

      <ConfirmCard
        open={target !== null}
        onOpenChange={(open) => (open ? null : setTarget(null))}
        message={<>هل تؤكد حذف غرفة «{target?.name}»؟</>}
        note="تُحذف نهائيًا ولا يمكن استرجاعها."
        confirmLabel="تاكيد الحذف"
        onConfirm={() => (target ? remove.mutate(target.id) : null)}
      />
    </>
  );
}

function Bans() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: keys.bans, queryFn: fetchBans });
  const unban = useMutation({
    mutationFn: (userId: string) => unbanUser(userId),
    onSuccess: async () => {
      toast("تم رفع الحظر عن الحساب");
      await queryClient.invalidateQueries({ queryKey: ["bans"] });
    },
    onError: failed,
  });

  if (list.isPending) return loadingText;
  if (list.isError) return errorText;
  if (list.data.length === 0) return <RecordsEmpty text="لا توجد حسابات محظورة. الحظر يتم من ملف المستخدم." />;

  return (
    <ul className="space-y-2">
      {list.data.map((b) => (
        <li key={b.user_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-page px-3.5 py-2.5">
          <img src={b.banned?.avatar_url ?? mask} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover" />
          <Link to="/profile/$userId" params={{ userId: b.user_id }} className="min-w-0">
            <span className="block truncate text-[15px] font-bold">{b.banned?.display_name ?? "مستخدم"}</span>
            {b.banned ? (
              <span className="block text-xs text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
                UID:{b.banned.public_id}
              </span>
            ) : null}
          </Link>
          <button type="button" disabled={unban.isPending} onClick={() => unban.mutate(b.user_id)} className="h-8 rounded-full border border-teal px-3 text-sm text-teal disabled:opacity-50">
            رفع الحظر
          </button>
        </li>
      ))}
    </ul>
  );
}

function Recharges() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: keys.allRecharges, queryFn: fetchAllRecharges });
  const now = Date.now();
  const decide = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) => decideRecharge(v.id, v.approve),
    onSuccess: (_data, v) => toast(v.approve ? "تم الشحن" : "تم رفض الطلب"),
    onError: failed,
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["recharges"] }), queryClient.invalidateQueries({ queryKey: ["wallet"] })]),
  });

  if (list.isPending) return loadingText;
  if (list.isError) return errorText;
  if (list.data.length === 0) return <RecordsEmpty text="لا توجد طلبات شحن بعد" />;

  return (
    <ul className="space-y-2">
      {list.data.map((r) => {
        const status = asRechargeStatus(r.status);
        const price = priceForCoins(r.coins);
        return (
          <li key={r.id} className="rounded-xl bg-page px-3.5 py-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <img src={r.requester?.avatar_url ?? mask} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover" />
              <Link to="/profile/$userId" params={{ userId: r.user_id }} className="min-w-0">
                <span className="block truncate text-[15px] font-bold">{r.requester?.display_name ?? "مستخدم"}</span>
                <span className="block truncate text-xs text-ink-soft">
                  {r.requester ? <span dir="ltr">UID:{r.requester.public_id}</span> : null} · {timeAgo(r.created_at, now)}
                </span>
              </Link>
              <span className="text-end">
                <span className="flex items-center justify-end gap-1 text-base font-bold text-gold-deep">
                  <img src={coin} alt="" className="size-4 object-contain" />
                  {r.coins}
                </span>
                {price === null ? null : <span className="block text-xs text-ink-soft">{formatEgp(price)}</span>}
              </span>
            </div>
            {status === "pending" ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: r.id, approve: true })}
                  className="h-9 rounded-full bg-teal text-sm font-bold text-on-media disabled:opacity-50"
                >
                  موافقة
                </button>
                <button
                  type="button"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: r.id, approve: false })}
                  className="h-9 rounded-full border border-destructive text-sm text-destructive disabled:opacity-50"
                >
                  رفض
                </button>
              </div>
            ) : (
              <p className={`mt-2 text-sm font-bold ${status === "approved" ? "text-teal" : "text-destructive"}`}>{RECHARGE_STATUS_LABEL[status]}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
