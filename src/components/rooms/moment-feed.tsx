import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Trash2 } from "lucide-react";

import mask from "@/assets/mask.webp";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useIsAdmin } from "@/hooks/use-admin";
import { useAuthUser } from "@/hooks/use-auth";
import { deleteMoment, fetchMoments, keys, setMomentLike, timeAgo, type Moment } from "@/lib/rooms-data";
import { EmptyPanel, UserDisplayName } from "./bits";

/** `group` shows the moments of several authors at once, such as a family's members; its `key` names the group in the cache. */
export function MomentFeed({ authorId, group, topic, emptyText }: { authorId?: string; group?: { key: string; ids: string[] }; topic?: string | undefined; emptyText: string }) {
  const { user } = useAuthUser();
  const userId = user?.id ?? null;
  const { isAdmin } = useIsAdmin();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [zoom, setZoom] = useState<string | null>(null);
  const key = keys.moments(userId, topic ? `topic:${topic}` : (group?.key ?? authorId));

  const moments = useQuery({ queryKey: key, queryFn: () => fetchMoments(userId, authorId, group?.ids, topic) });
  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: ["moments"] }), queryClient.invalidateQueries({ queryKey: ["profile-stats"] })]);

  const like = useMutation({
    mutationFn: (m: Moment) => setMomentLike(userId ?? "", m.id, !m.liked),
    onMutate: (m) => {
      queryClient.setQueryData<Moment[]>(key, (list) =>
        list?.map((p) => (p.id === m.id ? { ...p, liked: !m.liked, likes: p.likes + (m.liked ? -1 : 1) } : p)),
      );
    },
    onSettled: refresh,
  });

  const remove = useMutation({ mutationFn: (m: Moment) => deleteMoment(m), onSuccess: refresh });

  const now = Date.now();
  const list = moments.data ?? [];

  if (moments.isPending) return <p className="py-8 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (moments.isError)
    return (
      <p role="alert" className="py-8 text-center text-sm text-destructive">
        تعذّر تحميل اللحظات، أعد المحاولة لاحقًا.
      </p>
    );
  if (list.length === 0) return <EmptyPanel text={emptyText} />;

  return (
    <>
      <ul className="space-y-2.5">
        {list.map((p) => (
          <li key={p.id}>
            <article className="rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-gold/35">
              <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5">
                <Link to="/profile/$userId" params={{ userId: p.authorId }} aria-label={`ملف ${p.authorName}`}>
                  <img
                    src={p.authorAvatar ?? mask}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="size-10 rounded-full object-cover ring-2 ring-gold ring-offset-1 ring-offset-surface"
                  />
                </Link>
                <div className="min-w-0">
                  <UserDisplayName name={p.authorName} className="text-start text-[15px]" />
                  <p className="text-xs text-ink-soft">{timeAgo(p.createdAt, now)}</p>
                </div>
                {p.authorId === userId || isAdmin ? (
                  <button
                    type="button"
                    aria-label="حذف اللحظة"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(p)}
                    className="grid size-9 place-items-center rounded-full text-ink-soft"
                  >
                    <Trash2 className="size-[18px]" />
                  </button>
                ) : null}
              </header>

              {p.topic ? (
                <Link to="/" search={{ tab: "moments", topic: p.topic }} className="mt-2 inline-block rounded-full bg-mint px-2.5 py-0.5 text-[13px] font-bold text-teal">
                  #{p.topic}
                </Link>
              ) : null}
              {p.body ? <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-6 text-ink">{p.body}</p> : null}

              {p.images.length > 0 ? (
                <div className={`mt-2 grid gap-1 overflow-hidden rounded-xl ${p.images.length === 1 ? "grid-cols-1" : p.images.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                  {p.images.map((src, i) => (
                    <button key={src} type="button" onClick={() => setZoom(src)} aria-label={`عرض الصورة ${i + 1}`} className="block bg-chip">
                      <img
                        src={src}
                        alt={`صورة ${i + 1} من لحظة ${p.authorName}`}
                        loading="lazy"
                        className={`w-full object-cover ${p.images.length === 1 ? "aspect-[4/3]" : "aspect-square"}`}
                      />
                    </button>
                  ))}
                </div>
              ) : null}

              <footer className="mt-2.5 flex items-center gap-2 border-t border-chip-border/60 pt-2.5 text-sm text-ink-soft">
                <button
                  type="button"
                  onClick={() => (userId ? like.mutate(p) : void navigate({ to: "/auth" }))}
                  aria-pressed={p.liked}
                  aria-label="إعجاب"
                  className={`flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors ${p.liked ? "bg-like/10 font-bold text-like" : "bg-chip"}`}
                >
                  <Heart className="size-5" fill={p.liked ? "currentColor" : "none"} />
                  {p.likes}
                </button>
                {p.authorId !== userId ? (
                  <Link to="/messages/$userId" params={{ userId: p.authorId }} className="flex h-8 items-center gap-1.5 rounded-full bg-chip px-3">
                    <MessageCircle className="size-5" />
                    رسالة خاصة
                  </Link>
                ) : null}
              </footer>
            </article>
          </li>
        ))}
      </ul>

      <Dialog open={zoom !== null} onOpenChange={(o) => (o ? null : setZoom(null))}>
        <DialogContent className="max-w-[calc(100vw-1rem)] border-0 bg-cover p-1 sm:max-w-md">
          <DialogTitle className="sr-only">عرض الصورة</DialogTitle>
          <DialogDescription className="sr-only">صورة من اللحظة بالحجم الكامل</DialogDescription>
          {zoom ? <img src={zoom} alt="صورة اللحظة" className="max-h-[80dvh] w-full rounded-md object-contain" /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
