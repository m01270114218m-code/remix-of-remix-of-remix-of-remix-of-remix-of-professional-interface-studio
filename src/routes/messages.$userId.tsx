import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Send } from "lucide-react";
import { toast } from "sonner";

import mask from "@/assets/mask.webp";
import { SignInGate } from "@/components/rooms/settings-screen";
import { ProfileAvatar, UserDisplayName } from "@/components/rooms/bits";
import { supabase } from "@/integrations/supabase/client";
import { useGoBack } from "@/hooks/use-back";
import { screenHead } from "@/lib/head";
import { useVipLevel } from "@/hooks/use-wallet";
import { MAX_MESSAGE, fetchChat, fetchProfile, keys, markRead, sendMessage } from "@/lib/rooms-data";

export const Route = createFileRoute("/messages/$userId")({
  head: () => screenHead("محادثة", "محادثة خاصة."),
  component: ChatPage,
});

function ChatPage() {
  const { userId: otherId } = Route.useParams();
  const goBack = useGoBack();
  const other = useQuery({ queryKey: keys.profile(otherId), queryFn: () => fetchProfile(otherId) });
  const otherVip = useVipLevel(other.data?.id);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto flex h-dvh w-full max-w-[480px] flex-col bg-mint font-sans text-ink">
        <header className="sticky top-0 z-20 grid min-h-[68px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-chip-border/40 bg-mint/95 px-3 pb-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] shadow-sm backdrop-blur-xl">
          <Link to="/messages" search={{}} onClick={goBack} aria-label="رجوع" className="grid size-10 place-items-center rounded-full active:bg-chip">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <div className="min-w-0 text-center">
            <UserDisplayName name={other.data?.display_name ?? "…"} vip={otherVip} className="text-[17px] font-bold text-ink" />
            <p className="mt-0.5 text-[11px] text-ink-soft">محادثة خاصة</p>
          </div>
          <Link to="/profile/$userId" params={{ userId: otherId }} aria-label="فتح الملف الشخصي" className="rounded-full">
            <ProfileAvatar userId={otherId} src={other.data?.avatar_url ?? mask} className="size-10 rounded-full ring-2 ring-card shadow-sm" />
          </Link>
        </header>
        <SignInGate>{(userId) => <Chat userId={userId} otherId={otherId} />}</SignInGate>
      </main>
    </div>
  );
}

function Chat({ userId, otherId }: { userId: string; otherId: string }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const chat = useQuery({ queryKey: keys.chat(userId, otherId), queryFn: () => fetchChat(userId, otherId) });
  const count = chat.data?.length ?? 0;

  useEffect(() => {
    const channel = supabase
      .channel(`dm-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "direct_messages" }, (payload) => {
        const row = payload.new as { sender_id?: string; recipient_id?: string };
        const belongsToChat = (row.sender_id === userId && row.recipient_id === otherId) || (row.sender_id === otherId && row.recipient_id === userId);
        if (!belongsToChat) return;
        void queryClient.invalidateQueries({ queryKey: keys.chat(userId, otherId) });
        void queryClient.invalidateQueries({ queryKey: keys.conversations(userId) });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "private_messages" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.chat(userId, otherId) });
        void queryClient.invalidateQueries({ queryKey: keys.conversations(userId) });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId, otherId]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
    if (count === 0) return;
    void markRead(userId, otherId).then(() => queryClient.invalidateQueries({ queryKey: ["messages", userId, "unread"] }));
  }, [count, userId, otherId, queryClient]);

  const send = useMutation({
    mutationFn: (body: string) => sendMessage(userId, otherId, body),
    onSuccess: async () => {
      setText("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.chat(userId, otherId) }),
        queryClient.invalidateQueries({ queryKey: keys.conversations(userId) }),
        queryClient.invalidateQueries({ queryKey: ["messages", userId, "unread"] }),
      ]);
    },
    onError: () => toast.error("تعذّر الإرسال، لا يمكنك مراسلة هذا الحساب حاليًا"),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !send.isPending && userId !== otherId) send.mutate(text);
  };

  return (
    <>
      <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-mint px-3 py-4" aria-label="الرسائل">
        {chat.isPending ? <li className="py-8 text-center text-sm text-ink-soft">جارٍ التحميل…</li> : null}
        {chat.isSuccess && count === 0 ? (
          <li className="py-10 text-center text-sm text-ink-soft">ابدأ المحادثة بأول رسالة</li>
        ) : null}
        {(chat.data ?? []).map((m) => (
          <li key={m.id} className={`flex items-end gap-2 ${m.sender_id === userId ? "justify-start" : "justify-end"}`}>
            {m.sender_id !== userId ? (
              <ProfileAvatar userId={otherId} src={other.data?.avatar_url ?? mask} className="mb-0.5 size-8 rounded-full" />
            ) : null}
            <p
              className={`max-w-[78%] whitespace-pre-wrap break-words rounded-3xl px-4 py-2.5 text-[15px] leading-6 shadow-sm ${
                m.sender_id === userId
                  ? "rounded-ss-md bg-teal text-on-media"
                  : "rounded-se-md border border-chip-border/40 bg-surface text-ink"
              }`}
            >
              {m.body}
            </p>
          </li>
        ))}
        <li aria-hidden="true"><div ref={end} /></li>
      </ul>
      <form onSubmit={submit} className="sticky bottom-0 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-chip-border/40 bg-surface px-3 pb-[calc(env(safe-area-inset-bottom)+0.65rem)] pt-2.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_MESSAGE}
          placeholder="قُل شيئًا…"
          aria-label="نص الرسالة"
          className="h-12 min-w-0 rounded-full border border-chip-border/50 bg-chip px-4 text-[15px] text-ink outline-hidden transition focus:ring-2 focus:ring-teal"
        />
        <button type="submit" aria-label="إرسال" disabled={!text.trim() || send.isPending} className="grid size-11 place-items-center rounded-full bg-teal text-on-media shadow-sm transition-transform active:scale-95 disabled:opacity-50">
          <Send className="size-5 -scale-x-100" />
        </button>
      </form>
    </>
  );
}
