import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Plus, Mic } from "lucide-react";

import plaque from "@/assets/plaque.webp";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthUser } from "@/hooks/use-auth";
import { createRoom, fetchFollowing, fetchMyRoom, fetchRecentRooms, keys, unfollowRoom } from "@/lib/rooms-data";
import { EmptyPanel, Equalizer, Flag, LetterTile, SectionTitle, UserDisplayName } from "./bits";

function TealCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="-mx-1.5 flex min-h-[5.75rem] items-center gap-3 drop-shadow-lg"
      style={{
        borderStyle: "solid",
        borderColor: "transparent",
        borderWidth: "20px 46px",
        borderImage: `url(${plaque}) 50 150 fill / 20px 46px stretch`,
      }}
    >
      <div className="-mx-4 flex min-w-0 flex-1 items-center gap-3">{children}</div>
    </div>
  );
}

export function MineTab() {
  const { user, loading } = useAuthUser();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const userId = user?.id ?? "";

  const room = useQuery({ queryKey: keys.myRoom(userId), queryFn: () => fetchMyRoom(userId), enabled: !!user });
  const following = useQuery({ queryKey: keys.following(userId), queryFn: () => fetchFollowing(userId), enabled: !!user });
  const recent = useQuery({ queryKey: ["mine-recent-rooms", userId], queryFn: () => fetchRecentRooms(userId), enabled: !!user, staleTime: 0, refetchOnMount: "always" });

  const create = useMutation({
    mutationFn: (roomName: string) => createRoom(userId, roomName),
    onSuccess: async () => {
      setOpen(false);
      setName("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.myRoom(userId) }),
        queryClient.invalidateQueries({ queryKey: keys.rooms }),
      ]);
    },
  });

  const unfollow = useMutation({
    mutationFn: (roomId: string) => unfollowRoom(userId, roomId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.following(userId) }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed) create.mutate(trimmed);
  };

  const followed = (following.data ?? []).flatMap((f) => (f.room ? [f.room] : []));

  return (
    <div className="space-y-4 px-3 pt-2">
      <section className="space-y-2" aria-label="غرفتي">
        <SectionTitle>غرفتي</SectionTitle>
        {loading || (user && room.isPending) ? (
          <TealCard>
            <p className="w-full text-center text-sm text-on-media/80">جارٍ التحميل…</p>
          </TealCard>
        ) : !user ? (
          <TealCard>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-on-media/15 text-gold-light">
              <Mic className="size-8" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-on-media">أنشئ غرفتك الخاصة</p>
              <p className="text-sm text-on-media/80">سجّل الدخول أولًا</p>
            </div>
            <Link to="/auth" className="btn-gold grid h-10 shrink-0 place-items-center rounded-full px-4 text-sm">
              تسجيل الدخول
            </Link>
          </TealCard>
        ) : room.isError ? (
          <TealCard>
            <p role="alert" className="w-full text-center text-sm text-on-media">
              تعذّر تحميل غرفتك، أعد المحاولة لاحقًا.
            </p>
          </TealCard>
        ) : room.data ? (
          <Link to="/room/$roomId" params={{ roomId: room.data.id }} className="block">
          <TealCard>
            <span className="frame-gold shrink-0 rounded-2xl p-[2px]"><LetterTile letter={room.data.name.charAt(0)} className="size-14 rounded-[14px] text-4xl" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2">
                <Flag country="eg" />
                <span className="truncate text-base font-bold text-on-media">{room.data.name}</span>
              </p>
              <p className="mt-1 text-sm text-on-media/80" dir="ltr" style={{ textAlign: "right" }}>
                ID:{room.data.id.slice(0, 8)}
              </p>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-on-media" dir="ltr">
              0 <Equalizer />
            </span>
          </TealCard>
          </Link>
        ) : (
          <TealCard>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-on-media/15 text-gold-light">
              <Mic className="size-8" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-on-media">ليس لديك غرفة بعد</p>
              <p className="text-sm text-on-media/80">أنشئ غرفتك الآن</p>
            </div>
            <button type="button" onClick={() => setOpen(true)} className="btn-gold flex h-10 shrink-0 items-center gap-1 rounded-full px-4 text-sm">
              <Plus className="size-4" strokeWidth={3} />
              إنشاء غرفة
            </button>
          </TealCard>
        )}
      </section>

      <section className="space-y-2" aria-label="الزيارة الأخيرة">
        <SectionTitle
          action={
            <span className="text-teal" aria-hidden="true">
              <ChevronLeft className="size-5" strokeWidth={2.5} />
            </span>
          }
        >
          الزيارة الأخيرة
        </SectionTitle>
        {loading || (user && recent.isPending) ? (
          <EmptyPanel text="جارٍ تحميل الزيارات الأخيرة…" />
        ) : recent.isError ? (
          <p role="alert" className="rounded-xl bg-surface p-3 text-center text-sm text-destructive">تعذّر تحميل الزيارات الأخيرة</p>
        ) : recent.data?.length ? (
          <ul dir="rtl" className="flex w-full max-w-full flex-row flex-nowrap snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {recent.data.map((r) => (
              <li key={r.id} className="w-[116px] min-w-[116px] max-w-[116px] shrink-0 snap-start">
                <Link to="/room/$roomId" params={{ roomId: r.id }} aria-label={`دخول غرفة ${r.name}`} className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-chip shadow-sm ring-1 ring-gold/45">
                  {r.cover ? (
                    <img src={r.cover} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-200 group-active:scale-[1.03]" />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center text-4xl">🎙️</span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/45 to-transparent px-2 pb-2 pt-7 text-center">
                    <span className="block truncate text-xs font-bold text-white drop-shadow">{r.name}</span>
                    <span className="mt-0.5 block text-[10px] text-white/80">زيارات: {r.visitCount}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyPanel text="لا توجد زيارات بعد" />
        )}
      </section>

      <section className="space-y-2" aria-label="متابعتي">
        <SectionTitle>متابعتي</SectionTitle>

        <h3 className="text-sm text-ink-soft">غرفة الأعضاء</h3>
        <EmptyPanel text="لم تنضم إلى أي غرفة كعضو بعد" />

        <h3 className="pt-1 text-sm text-ink-soft">اعجاب الغرفة</h3>
        {followed.length === 0 ? (
          <EmptyPanel text="لا يوجد سجل المتابعة حاليا" />
        ) : (
          <ul className="space-y-2">
            {followed.map((f) => (
              <li key={f.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-surface p-2 shadow-sm ring-1 ring-gold/40">
                <LetterTile letter={f.name.charAt(0)} className="size-14 rounded-xl text-3xl" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold text-ink">{f.name}</p>
                  <UserDisplayName name={f.owner?.display_name ?? ""} className="text-start text-xs" />
                </div>
                <button
                  type="button"
                  disabled={unfollow.isPending}
                  onClick={() => unfollow.mutate(f.id)}
                  className="h-8 rounded-full border border-chip-border bg-chip px-3 text-xs text-ink-soft"
                >
                  إلغاء المتابعة
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-sm">
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader className="text-start">
              <DialogTitle>إنشاء غرفة</DialogTitle>
              <DialogDescription>اختر اسمًا لغرفتك. لكل حساب غرفة واحدة.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="room-name">اسم الغرفة</Label>
              <Input id="room-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="مثال: مجلس الأصدقاء" autoFocus />
            </div>
            {create.isError ? (
              <p role="alert" className="text-sm text-destructive">
                تعذّر إنشاء الغرفة، حاول مرة أخرى.
              </p>
            ) : null}
            <DialogFooter>
              <button type="submit" disabled={!name.trim() || create.isPending} className="btn-gold h-11 w-full rounded-full text-base disabled:opacity-50">
                إنشاء
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
