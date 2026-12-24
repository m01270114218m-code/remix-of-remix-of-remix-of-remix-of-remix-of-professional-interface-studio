import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";

import mask from "@/assets/mask.webp";
import { MAX_MOMENT_IMAGES, MAX_MOMENT_TEXT, canPublishMoment, postMoment } from "@/lib/rooms-data";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  name: string;
  avatar: string | null;
};

const MAX_FILE_BYTES = 15 * 1024 * 1024;

export function MomentComposer({ open, onOpenChange, userId, name, avatar }: Props) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const publish = useMutation({
    mutationFn: () => postMoment(userId, text, files),
    onSuccess: async () => {
      setText("");
      setFiles([]);
      setNotice(null);
      onOpenChange(false);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["moments"] }), queryClient.invalidateQueries({ queryKey: ["profile-stats"] })]);
    },
  });

  const addFiles = (picked: FileList | null) => {
    if (!picked) return;
    const images = Array.from(picked).filter((f) => f.type.startsWith("image/") && f.size <= MAX_FILE_BYTES);
    const room = MAX_MOMENT_IMAGES - files.length;
    setNotice(
      images.length < picked.length
        ? "بعض الملفات ليست صورًا أو حجمها كبير جدًا."
        : images.length > room
          ? `يمكن إضافة ${MAX_MOMENT_IMAGES} صور كحد أقصى.`
          : null,
    );
    setFiles((cur) => [...cur, ...images.slice(0, Math.max(0, room))]);
  };

  const ready = canPublishMoment(text, files.length);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && !publish.isPending) publish.mutate();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          dir="rtl"
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[88dvh] w-full max-w-[480px] flex-col rounded-t-3xl bg-surface font-sans text-ink shadow-2xl outline-hidden data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom"
        >
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-chip-border/60 px-3 py-2.5">
              <DialogPrimitive.Close type="button" aria-label="إغلاق" className="grid size-9 place-items-center rounded-full text-ink-soft">
                <X className="size-5" />
              </DialogPrimitive.Close>
              <DialogPrimitive.Title className="text-center text-base font-bold">نشر لحظة</DialogPrimitive.Title>
              <button type="submit" disabled={!ready || publish.isPending} className="btn-gold h-9 rounded-full px-5 text-sm disabled:opacity-50">
                {publish.isPending ? "جارٍ النشر…" : "نشر"}
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5">
                <img src={avatar ?? mask} alt="" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover ring-2 ring-gold" />
                <p className="truncate text-[15px] font-bold">{name}</p>
              </div>

              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MAX_MOMENT_TEXT}
                rows={5}
                placeholder="شارك لحظتك مع الجميع…"
                aria-label="نص اللحظة"
                autoFocus
                className="mt-3 w-full resize-none bg-transparent text-base leading-7 text-ink outline-hidden placeholder:text-ink-soft/70"
              />

              <ul className="mt-1 grid grid-cols-3 gap-2" aria-label="الصور المرفقة">
                {previews.map((src, i) => (
                  <li key={src} className="relative">
                    <img src={src} alt={`صورة مرفقة ${i + 1}`} className="aspect-square w-full rounded-xl object-cover ring-1 ring-chip-border" />
                    <button
                      type="button"
                      aria-label={`إزالة الصورة ${i + 1}`}
                      onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                      className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-scrim text-on-media"
                    >
                      <X className="size-3.5" strokeWidth={3} />
                    </button>
                  </li>
                ))}
                {files.length < MAX_MOMENT_IMAGES ? (
                  <li>
                    <button
                      type="button"
                      onClick={() => picker.current?.click()}
                      className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-chip-border bg-chip/60 text-ink-soft"
                    >
                      <ImagePlus className="size-7" />
                      <span className="text-xs">إضافة صورة</span>
                    </button>
                  </li>
                ) : null}
              </ul>
              <input
                ref={picker}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-label="اختيار صور"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />

              {notice ? <p className="mt-2 text-xs text-ink-soft">{notice}</p> : null}
              {publish.isError ? (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  تعذّر النشر، حاول مرة أخرى.
                </p>
              ) : null}
            </div>

            <footer className="flex items-center justify-between border-t border-chip-border/60 px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2.5 text-xs text-ink-soft">
              <span>
                {files.length}/{MAX_MOMENT_IMAGES} صور
              </span>
              <span dir="ltr">
                {text.length}/{MAX_MOMENT_TEXT}
              </span>
            </footer>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
