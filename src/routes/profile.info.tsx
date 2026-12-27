import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Plus, X } from "lucide-react";
import { toast } from "sonner";

import mask from "@/assets/mask.webp";
import { ScreenHeader } from "@/components/rooms/screen-header";
import { Flag, ProfileAvatar, UserDisplayName, countryFlagCode } from "@/components/rooms/bits";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { PROFILE_PHOTO_SLOTS, ageFrom, fetchProfile, fetchProfilePhotos, keys, removeProfilePhoto, setProfilePhoto } from "@/lib/rooms-data";

export const Route = createFileRoute("/profile/info")({
  head: () => screenHead("معلومات شخصية", "صور ملفك الشخصي ومعلوماتك الأساسية."),
  component: () => (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-page pb-10 font-sans text-ink">
        <ScreenHeader title="معلومات شخصية" />
        <div className="mt-5 px-2.5">
          <SignInGate>{(userId) => <Info userId={userId} />}</SignInGate>
        </div>
      </main>
    </div>
  ),
});

const SLOT_LABEL: Record<number, string> = { 0: "صورة الغلاف", 1: "صور الحياة اليومية", 2: "صور السفر" };

function Info({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId) });
  const photos = useQuery({ queryKey: keys.photos(userId), queryFn: () => fetchProfilePhotos(userId) });
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);

  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.photos(userId) });
  const failed = (error: unknown) => toast.error(error instanceof Error ? `تعذّر حفظ الصورة: ${error.message}` : "تعذّر حفظ الصورة، حاول مرة أخرى");
  const upload = useMutation({
    mutationFn: ({ slot, file, previous }: { slot: number; file: File; previous: string | null }) => setProfilePhoto(userId, slot, file, previous),
    onSuccess: refresh,
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: ({ slot, path }: { slot: number; path: string }) => removeProfilePhoto(userId, slot, path),
    onSuccess: refresh,
    onError: failed,
  });
  const busy = upload.isPending || remove.isPending;
  const p = profile.data;

  return (
    <>
      <ul className="grid grid-cols-3 gap-1.5" aria-label="صور الملف الشخصي">
        {PROFILE_PHOTO_SLOTS.map((slot) => {
          const photo = photos.data?.find((ph) => ph.slot === slot);
          const label = SLOT_LABEL[slot];
          const name = label ?? `صورة إضافية ${slot - 2}`;
          return (
            <li key={slot} className={`relative overflow-hidden rounded-xl bg-surface ${slot === 0 ? "col-span-3 aspect-[16/9]" : "aspect-square"}`}>
              <label className={`grid size-full place-items-center ${busy ? "opacity-60" : "cursor-pointer"}`}>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  aria-label={photo ? `تغيير ${name}` : `إضافة ${name}`}
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) upload.mutate({ slot, file, previous: photo?.path ?? null });
                  }}
                />
                {photo ? (
                  <img src={photo.url} alt={name} className="size-full object-cover" />
                ) : (
                  <Plus className={`${slot === 0 ? "size-16" : "size-12"} ${label ? "text-teal" : "text-chip-border"}`} strokeWidth={3} />
                )}
              </label>
              {label ? <span className="pointer-events-none absolute bottom-0 start-0 rounded-tl-lg bg-teal px-2 py-0.5 text-xs text-on-media">{label}</span> : null}
              {photo ? (
                <button
                  type="button"
                  aria-label={`حذف ${name}`}
                  disabled={busy}
                  onClick={() => remove.mutate({ slot, path: photo.path })}
                  className="absolute end-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-scrim text-on-media"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <h2 className="px-2 pb-2.5 pt-6 text-sm text-ink-soft">ملف اساسي</h2>
      <Link to="/profile/edit" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-surface px-4 py-4" aria-label="تحرير الملف الشخصي">
        <span className="min-w-0">
          <span className="flex items-center gap-3">
            <ProfileAvatar userId={userId} src={p?.avatar_url ?? mask} className="size-12 shrink-0" />
            <span className="min-w-0 flex-1">
              <UserDisplayName name={p?.display_name ?? "…"} vip={Number(p?.vip ?? 0)} className="text-start text-base text-ink" />
              {p?.birthday && today ? <span className="ms-2 font-normal">{ageFrom(p.birthday, today)}</span> : null}
              {p?.country && countryFlagCode(p.country) ? (
                <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                  <Flag country={countryFlagCode(p.country)!} />
                  {p.country}
                </span>
              ) : null}
            </span>
          </span>
          <span className="mt-3 block whitespace-pre-wrap break-words text-[15px] leading-6 text-ink-soft">{p?.bio || "لم تكتب توقيعك بعد"}</span>
        </span>
        <ChevronLeft className="size-5 text-ink-soft/50" />
      </Link>
    </>
  );
}
