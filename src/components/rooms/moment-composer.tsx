import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";

import { icon3d } from "@/components/rooms/icons3d";
import { MAX_MOMENT_IMAGES, MAX_MOMENT_TEXT, MAX_TOPIC, canPublishMoment, postMoment } from "@/lib/rooms-data";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  name: string;
  initialTopic?: string | undefined;
};

const MAX_FILE_BYTES = 15 * 1024 * 1024;

export function MomentComposer({ open, onOpenChange, userId, name, initialTopic }: Props) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const shownTopic = topic ?? initialTopic ?? null;

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const publish = useMutation({
    mutationFn: () => postMoment(userId, text, files, shownTopic ?? ""),
    onSuccess: async () => {
      setText("");
      setFiles([]);
      setTopic(null);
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
            <header dir="ltr" className="grid grid-cols-[5rem_minmax(0,1fr)_5rem] items-center gap-2 px-3 py-3">
              <button type="submit" disabled={!ready || publish.isPending} className="btn-teal h-9 rounded-full text-sm font-bold text-gold-light disabled:opacity-50">
                {publish.isPending ? "…" : "رفع"}
              </button>
              <DialogPrimitive.Title dir="rtl" className="text-center text-[17px] font-bold">
                نشر الحالة
              </DialogPrimitive.Title>
              <DialogPrimitive.Close type="button" aria-label="إغلاق" className="grid size-9 place-items-center justify-self-end rounded-full text-ink-soft">
                <X className="size-6" />
              </DialogPrimitive.Close>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
              <p className="sr-only">ينشر باسم {name}</p>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MAX_MOMENT_TEXT}
                rows={3}
                placeholder="شارك لحظتك مع الجميع…"
                aria-label="نص اللحظة"
                className="w-full resize-none bg-transparent text-base leading-7 text-ink outline-hidden placeholder:text-ink-soft/70"
              />

              <ul className="grid grid-cols-3 gap-2" aria-label="الصور المرفقة">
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
                    <button type="button" onClick={() => picker.current?.click()} aria-label="إضافة صورة" className="grid aspect-square w-full place-items-center rounded-xl bg-page text-ink-soft/60">
                      <Plus className="size-10" strokeWidth={1.5} />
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

              {files.length === 0 ? (
                <div className="mt-8 text-center">
                  <img src={icon3d.photo} alt="" className="mx-auto size-20 object-contain" />
                  <p className="mt-2 font-bold">اظهر نفسك</p>
                  <p className="mx-auto mt-1 max-w-64 text-sm leading-6 text-ink-soft">شارك حياتك بالصور، يمكنك الحصول على المزيد من الإعجابات والمتابعات</p>
                </div>
              ) : null}
              {notice ? <p className="mt-2 text-xs text-ink-soft">{notice}</p> : null}
              {publish.isError ? (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  تعذّر النشر، حاول مرة أخرى.
                </p>
              ) : null}
            </div>

            <footer className="space-y-2 border-t border-chip-border/60 px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2.5">
              {shownTopic !== null ? (
                <input
                  value={shownTopic}
                  onChange={(e) => setTopic(e.target.value)}
                  maxLength={MAX_TOPIC}
                  placeholder="اكتب الموضوع"
                  aria-label="الموضوع"
                  autoFocus={topic === ""}
                  className="h-10 w-full rounded-full bg-chip px-4 text-base outline-hidden focus:ring-2 focus:ring-teal"
                />
              ) : null}
              <div className="flex items-center gap-4 text-sm">
                <button type="button" onClick={() => setTopic(shownTopic === null ? "" : shownTopic)} className="flex items-center gap-1.5">
                  <img src={icon3d.topic} alt="" className="size-8 object-contain" />
                  اضافة الموضوع #
                </button>
                <button type="button" disabled={files.length >= MAX_MOMENT_IMAGES} onClick={() => picker.current?.click()} className="flex items-center gap-1.5 disabled:opacity-50">
                  <img src={icon3d.photo} alt="" className="size-8 object-contain" />
                  اضافة الصور
                </button>
                <span dir="ltr" className="ms-auto text-xs text-ink-soft">
                  {text.length}/{MAX_MOMENT_TEXT}
                </span>
              </div>
            </footer>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
