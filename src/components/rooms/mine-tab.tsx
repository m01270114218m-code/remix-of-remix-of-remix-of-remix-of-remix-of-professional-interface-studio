import { useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Plus, Mic, ImagePlus, X } from "lucide-react";

import plaque from "@/assets/plaque.webp";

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
  const [notice, setNotice] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const userId = user?.id ?? "";

  const room = useQuery({ queryKey: keys.myRoom(userId), queryFn: () => fetchMyRoom(userId), enabled: !!user });
  const following = useQuery({ queryKey: keys.following(userId), queryFn: () => fetchFollowing(userId), enabled: !!user });
  const recent = useQuery({ queryKey: ["mine-recent-rooms", userId], queryFn: () => fetchRecentRooms(userId), enabled: !!user, staleTime: 0, refetchOnMount: "always" });

  const create = useMutation({
    mutationFn: (values: { name: string; notice: string; cover: File | null }) => createRoom(userId, values.name, values.notice, values.cover),
    onSuccess: async () => {
      setOpen(false);
      setName("");
      setNotice("");
      setCoverFile(null);
      setCoverPreview(null);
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
    if (trimmed) create.mutate({ name: trimmed, notice: notice.trim(), cover: coverFile });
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
            <span className="frame-gold shrink-0 overflow-hidden rounded-2xl p-[2px]">
              {(room.data.cover_url || room.data.cover) ? (
                <img src={room.data.cover_url || room.data.cover} alt={`صورة غرفة ${room.data.name}`} className="size-14 rounded-[14px] object-cover" loading="lazy" />
              ) : (
                <LetterTile letter={room.data.name.charAt(0)} className="size-14 rounded-[14px] text-4xl" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2">
                <Flag country="eg" />
                <span className="truncate text-lg font-black tracking-wide text-gold-light drop-shadow-[0_1px_3px_rgba(0,0,0,.75)]">{room.data.name}</span>
              </p>
              {room.data.room_uid != null ? (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-gold/40 bg-black/25 px-2.5 py-1 text-[11px] font-bold text-gold-light shadow-sm" dir="ltr">
                  <span className="text-white/70">ID</span>
                  <b className="font-mono tracking-widest">{String(room.data.room_uid).replace(/[^0-9]/g, "")}</b>
                </span>
              ) : null}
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

      {open && (
        <div role="dialog" aria-modal="true" aria-label="معلومات الغرفة الجديدة" dir="rtl" className="absolute inset-0 z-[520] flex flex-col bg-white text-black">
          <header className="relative flex h-14 shrink-0 items-center justify-center">
            <button type="button" aria-label="رجوع" onClick={() => setOpen(false)} className="absolute start-4">
              <ChevronRight className="size-7" />
            </button>
            <h2 className="text-xl font-bold">معلومات الغرفة</h2>
          </header>
          <form onSubmit={submit} className="no-scrollbar min-h-0 flex-1 overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
            <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              event.target.value = "";
              if (!file || !file.type.startsWith("image/")) return;
              setCoverFile(file);
              setCoverPreview(URL.createObjectURL(file));
            }} />
            <div className="border-t-8 border-gray-100 first:border-t-0">
              <button type="button" onClick={() => coverInput.current?.click()} className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3 text-start">
                <span className="shrink-0 text-lg">غطاء الغرفة</span>
                <span className="flex min-w-0 items-center gap-2 text-gray-500">
                  {coverPreview ? <img src={coverPreview} alt="صورة الغرفة" className="size-12 rounded object-cover" /> : <span className="flex size-12 items-center justify-center rounded bg-cover text-2xl text-primary-foreground"><ImagePlus className="size-6" /></span>}
                  <ChevronLeft className="size-5 shrink-0" />
                </span>
              </button>
              <div className="flex min-h-14 items-center justify-between gap-3 border-t border-gray-200 px-5 py-3">
                <label htmlFor="new-room-name" className="flex shrink-0 items-center gap-2 text-lg">
                  <Flag country="eg" />
                  اسم الغرفة
                </label>
                <input id="new-room-name" autoFocus maxLength={30} required value={name} onChange={(event) => setName(event.target.value)} placeholder="اكتب اسم الغرفة" className="min-w-0 flex-1 bg-transparent text-left text-base text-black outline-none placeholder:text-gray-400" />
              </div>
            </div>
            <div className="border-t-8 border-gray-100">
              <div className="px-5 py-4">
                <label htmlFor="new-room-notice" className="mb-3 block text-lg">إعلان الغرفة</label>
                <textarea id="new-room-notice" maxLength={160} rows={3} value={notice} onChange={(event) => setNotice(event.target.value)} placeholder="اكتب إعلان الغرفة" className="w-full resize-none border-0 bg-transparent p-0 text-base text-black outline-none placeholder:text-gray-400 focus:ring-0" />
                <p className="mt-1 text-left text-xs text-gray-500">{notice.length}/160</p>
              </div>
            </div>
            {create.isError ? <p role="alert" className="mx-5 mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{create.error instanceof Error ? create.error.message : "تعذّر إنشاء الغرفة، حاول مرة أخرى."}</p> : null}
            <div className="px-5 pt-5">
              <button type="submit" disabled={!name.trim() || create.isPending} className="h-12 w-full rounded-full bg-black text-base font-bold text-white disabled:opacity-50">
                {create.isPending ? "جارٍ إنشاء الغرفة…" : "إنشاء الغرفة"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
