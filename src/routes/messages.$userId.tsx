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
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 bg-surface px-2.5 pb-2 pt-[calc(env(safe-area-inset-top)+0.75rem)] shadow-sm">
          <Link to="/messages" search={{}} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <UserDisplayName name={other.data?.display_name ?? "…"} vip={otherVip} className="text-[17px] text-ink" />
          <Link to="/profile/$userId" params={{ userId: otherId }} aria-label="فتح الملف الشخصي">
            <ProfileAvatar userId={otherId} src={other.data?.avatar_url ?? mask} className="size-9 rounded-full ring-2 ring-gold" />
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
    return () => {
      void supabase.removeChannel(channel);
    };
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
      <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-label="الرسائل">
        {chat.isPending ? <li className="text-center text-sm text-ink-soft">جارٍ التحميل…</li> : null}
        {chat.isSuccess && count === 0 ? <li className="text-center text-sm text-ink-soft">ابدأ المحادثة بأول رسالة</li> : null}
        {(chat.data ?? []).map((m) => (
          <li key={m.id} className={`flex ${m.sender_id === userId ? "justify-start" : "justify-end"}`}>
            <p
              className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-6 shadow-sm ${
                m.sender_id === userId ? "rounded-ss-sm bg-teal text-on-media" : "rounded-se-sm bg-surface"
              }`}
            >
              {m.body}
            </p>
          </li>
        ))}
        <li aria-hidden="true">
          <div ref={end} />
        </li>
      </ul>
      <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 bg-surface px-3 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_MESSAGE}
          placeholder="اكتب رسالة…"
          aria-label="نص الرسالة"
          className="h-11 min-w-0 rounded-full bg-chip px-4 text-base outline-hidden focus:ring-2 focus:ring-teal"
        />
        <button type="submit" aria-label="إرسال" disabled={!text.trim() || send.isPending} className="btn-gold grid size-11 place-items-center rounded-full disabled:opacity-50">
          <Send className="size-5 -scale-x-100" />
        </button>
      </form>
    </>
  );
}
