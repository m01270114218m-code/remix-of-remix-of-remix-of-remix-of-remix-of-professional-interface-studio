import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Image, Mic, SendHorizontal, Smile } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SignInGate } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";
import { fetchChat, fetchFriends, markRead, sendMessage } from "@/lib/rooms-data";
import { toast } from "sonner";

export const Route = createFileRoute("/messages/$userId")({
  head: () => screenHead("محادثة", "محادثة خاصة."),
  component: ChatPage,
});

function ChatPage() {
  const { userId } = Route.useParams();
  return <SignInGate>{(currentUserId) => <ChatContent userId={userId} currentUserId={currentUserId} />}</SignInGate>;
}

function ChatContent({ userId, currentUserId }: { userId: string; currentUserId: string }) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const client = useQueryClient();
  const friendsQuery = useQuery({ queryKey: ["messages-friends", currentUserId], queryFn: fetchFriends });
  const chatQuery = useQuery({ queryKey: ["private-chat", currentUserId, userId], queryFn: () => fetchChat(currentUserId, userId), refetchInterval: 3000 });
  const person = ((friendsQuery.data ?? []) as any[]).find((f) => String(f.friend_id ?? f.user_id ?? f.id ?? f.profile_id ?? "") === userId);
  const messages = (chatQuery.data ?? []) as any[];
  const mutation = useMutation({
    mutationFn: (body: string) => sendMessage(currentUserId, userId, body),
    onSuccess: async () => { setText(""); await client.invalidateQueries({ queryKey: ["private-chat", currentUserId, userId] }); await client.invalidateQueries({ queryKey: ["messages-conversations", currentUserId] }); },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر إرسال الرسالة"),
  });
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  useEffect(() => { void markRead(currentUserId, userId).catch(() => undefined); }, [currentUserId, userId, messages.length]);
  const onSubmit = (e: FormEvent) => { e.preventDefault(); const body = text.trim(); if (body) mutation.mutate(body); };
  const iconButton = "flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-muted";
  return (
    <div className="min-h-dvh bg-surface">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background shadow-soft">
        <header className="sticky top-0 z-10 grid h-14 grid-cols-[4.75rem_minmax(0,1fr)_4.75rem] items-center bg-inherit px-2">
          <Link to="/messages" aria-label="رجوع" className="flex size-10 items-center justify-center rounded-full text-foreground active:bg-muted"><ChevronRight className="size-7" strokeWidth={2.4} /></Link>
          <div className="min-w-0 text-center"><h1 className="truncate text-[19px] font-bold leading-snug text-foreground">{person?.display_name ?? person?.name ?? "محادثة"}</h1><span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground"><span className={"size-2 rounded-full " + (person?.is_online || person?.online ? "bg-emerald-500" : "bg-muted-foreground/50")} />{person?.is_online || person?.online ? "نشط الآن" : "محادثة خاصة"}</span></div>
          <div />
        </header>
        <main className="flex-1 space-y-3 overflow-y-auto px-3 pb-4">
          {messages.map((message, index) => {
            const body = String(message.body ?? message.content ?? message.message ?? "");
            const mine = String(message.sender_id ?? message.from_user_id ?? "") === currentUserId;
            return <div key={String(message.id ?? index)} className={"flex items-start gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {!mine && <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-white">{person?.avatar_url ? <img src={person.avatar_url} alt="" className="size-full object-cover" /> : String(person?.display_name ?? "؟").slice(0,1)}</span>}
              <p className={"max-w-[75%] break-words rounded-3xl px-4 py-2.5 text-[16px] leading-[1.7] shadow-soft " + (mine ? "rounded-es-md bg-gradient-primary text-primary-foreground" : "rounded-ss-md bg-card text-foreground")}>{body}</p>
            </div>;
          })}
          {chatQuery.isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">جارٍ تحميل المحادثة…</p> : null}
          <div ref={endRef} />
        </main>
        <form onSubmit={onSubmit} className="sticky bottom-0 flex items-center gap-1 bg-background px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <button type="button" aria-label="رسالة صوتية" className={iconButton}><Mic className="size-6" /></button>
          <button type="button" aria-label="إرسال صورة" className={iconButton}><Image className="size-6" /></button>
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-card ps-4 pe-2 shadow-soft"><input value={text} onChange={(e) => setText(e.target.value)} placeholder="قُل شيء" aria-label="اكتب رسالة" className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-hidden placeholder:text-muted-foreground" /><Smile className="size-6 shrink-0 text-foreground" /></label>
          {text.trim() ? <button type="submit" disabled={mutation.isPending} aria-label="إرسال" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95 disabled:opacity-50"><SendHorizontal className="size-5 rtl:-scale-x-100" /></button> : <span className={iconButton}><SendHorizontal className="size-5 opacity-30" /></span>}
        </form>
      </div>
    </div>
  );
}
