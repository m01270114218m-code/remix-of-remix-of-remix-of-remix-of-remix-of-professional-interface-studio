import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import mask from "@/assets/mask.webp";
import { EmptyPanel } from "@/components/rooms/bits";
import { SettingsScreen, SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { fetchBlocked, keys, unblockUser } from "@/lib/rooms-data";

export const Route = createFileRoute("/settings/blocked")({
  head: () => screenHead("القائمة السوداء", "المستخدمون الذين حظرتهم."),
  component: () => (
    <SettingsScreen title="القائمة السوداء">
      <SignInGate>{(userId) => <Blocked userId={userId} />}</SignInGate>
    </SettingsScreen>
  ),
});

function Blocked({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: keys.blocked(userId), queryFn: () => fetchBlocked(userId) });
  const unblock = useMutation({
    mutationFn: (otherId: string) => unblockUser(userId, otherId),
    onSuccess: async () => {
      toast("تم إلغاء الحظر");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["blocks"] }), queryClient.invalidateQueries({ queryKey: ["moments"] })]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر إلغاء الحظر"),
  });

  if (list.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (list.isError)
    return (
      <p role="alert" className="py-10 text-center text-sm text-destructive">
        تعذّر تحميل القائمة، أعد المحاولة لاحقًا.
      </p>
    );
  if (list.data.length === 0)
    return (
      <div className="px-3">
        <EmptyPanel text="لا يوجد مستخدمون في القائمة السوداء" />
        <p className="pt-3 text-center text-[13px] text-ink-soft">يمكنك حظر أي مستخدم من صفحته الشخصية، ولن تظهر لك لحظاته بعدها.</p>
      </div>
    );

  return (
    <ul className="divide-y divide-page bg-surface">
      {list.data.map((b) => (
        <li key={b.blocked_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <Link to="/profile/$userId" params={{ userId: b.blocked_id }} aria-label={`ملف ${b.blocked?.display_name ?? "مستخدم"}`}>
            <img src={b.blocked?.avatar_url ?? mask} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-11 rounded-full object-cover ring-2 ring-gold" />
          </Link>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-bold">{b.blocked?.display_name ?? "مستخدم"}</span>
            {b.blocked ? (
              <span className="block text-xs text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
                UID:{b.blocked.public_id}
              </span>
            ) : null}
          </span>
          <button
            type="button"
            disabled={unblock.isPending}
            onClick={() => unblock.mutate(b.blocked_id)}
            className="h-8 rounded-full border border-chip-border bg-chip px-3.5 text-[13px] disabled:opacity-50"
          >
            إلغاء الحظر
          </button>
        </li>
      ))}
    </ul>
  );
}
