import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, ChevronRight, Gamepad2, Gift, Image, Mic, MoreHorizontal, SendHorizontal, ShieldCheck, Smile, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SignInGate } from "@/components/rooms/settings-screen";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { screenHead } from "@/lib/head";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { blockUser, canBlock, fetchChat, fetchFriends, isBlocked, markRead, sendMessage, unblockUser } from "@/lib/rooms-data";
import { toast } from "sonner";

export const Route = createFileRoute("/messages/$userId")({
  head: () => screenHead("محادثة", "محادثة خاصة."),
  component: ChatPage,
});

function ChatPage() {
  const { userId } = Route.useParams();
  return <SignInGate>{(currentUserId) => <ChatContent userId={userId} currentUserId={currentUserId} />}</SignInGate>;
}

const iconButton = "flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-muted";

function ChatContent({ userId, currentUserId }: { userId: string; currentUserId: string }) {
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const client = useQueryClient();
  const friendsQuery = useQuery({ queryKey: ["messages-friends", currentUserId], queryFn: fetchFriends });
  const chatQuery = useQuery({ queryKey: ["private-chat", currentUserId, userId], queryFn: () => fetchChat(currentUserId, userId), refetchInterval: 3000 });
  const person = ((friendsQuery.data ?? []) as any[]).find((f) => String(f.friend_id ?? f.user_id ?? f.id ?? f.profile_id ?? "") === userId);
  const messages = (chatQuery.data ?? []) as any[];
  const blockable = canBlock(currentUserId, userId);
  const blockedQuery = useQuery({ queryKey: ["blocks", currentUserId, userId], queryFn: () => isBlocked(currentUserId, userId), enabled: blockable });
  const blocked = !!blockedQuery.data;

  const mutation = useMutation({
    mutationFn: (body: string) => sendMessage(currentUserId, userId, body),
    onSuccess: async () => {
      setText("");
      await client.invalidateQueries({ queryKey: ["private-chat", currentUserId, userId] });
      await client.invalidateQueries({ queryKey: ["messages-conversations", currentUserId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذّر إرسال الرسالة"),
  });
  const blockMutation = useMutation({
    mutationFn: (shouldBlock: boolean) => shouldBlock ? blockUser(currentUserId, userId) : unblockUser(currentUserId, userId),
    onSuccess: async (_, shouldBlock) => {
      toast(shouldBlock ? "تم حظر المستخدم" : "تم إلغاء حظر المستخدم");
      await client.invalidateQueries({ queryKey: ["blocks", currentUserId, userId] });
      setConfirmBlock(false);
      setMenuOpen(false);
    },
    onError: () => toast.error("تعذّر تنفيذ الطلب، حاول مرة أخرى"),
  });

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  useEffect(() => { void markRead(currentUserId, userId).catch(() => undefined); }, [currentUserId, userId, messages.length]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (body && !blocked) mutation.mutate(body);
  };
  const title = String(person?.display_name ?? person?.name ?? "محادثة");
  const avatar = person?.avatar_url ?? person?.avatar ?? null;
  const online = !!(person?.is_online ?? person?.online);
  const room = person?.room_name ?? person?.room ?? null;

  return (
    <div className="min-h-dvh bg-surface">
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-background pb-[calc(env(safe-area-inset-bottom)+6.5rem)] shadow-soft">
        <header className="sticky top-0 z-10 grid h-14 grid-cols-[4.75rem_minmax(0,1fr)_4.75rem] items-center bg-inherit px-2">
          <Link to="/messages" aria-label="رجوع" className="flex size-10 items-center justify-center rounded-full text-foreground active:bg-muted">
            <ChevronRight className="size-7" strokeWidth={2.4} />
          </Link>
          <div className="min-w-0 text-center">
            <h1 className="truncate text-[19px] font-bold leading-snug text-foreground">{title}</h1>
            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
              <span className={"size-2 rounded-full " + (online ? "bg-emerald-500" : "bg-muted-foreground/50")} />
              {online ? "نشط الآن" : person?.last_seen ? "آخر ظهور " + String(person.last_seen) : "محادثة خاصة"}
            </span>
          </div>
          <div className="flex items-center justify-end gap-1">
            {room ? <span title={"موجود الآن في غرفة " + String(room)} className="relative flex size-9 shrink-0 items-center justify-center">
              <span className="animate-room-pulse absolute inset-0 rounded-full bg-primary" />
              <span className="relative flex size-full items-center justify-center rounded-full bg-gradient-primary text-primary-foreground shadow-soft ring-2 ring-card">
                <span className="flex h-[18px] items-center gap-[2.5px]">{[0,1,2,3,4].map((n) => <span key={n} className="animate-sound-bar h-full w-[2.5px] rounded-full bg-current" style={{ animationDelay: `${n * -0.17}s` }} />)}</span>
              </span>
            </span> : null}
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger aria-label="خيارات" className="flex size-9 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-muted">
                <MoreHorizontal className="size-6" />
              </SheetTrigger>
              <SheetContent side="bottom" className="mx-auto max-w-[430px] gap-0 rounded-t-3xl border-0 bg-card px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 [&>button]:hidden">
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
                <div className="mb-4 flex items-center gap-3">
                  <span className="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-2xl text-white ring-2 ring-card">
                    {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : title.slice(0,1)}
                    {online ? <span className="absolute bottom-0 end-0 size-3 rounded-full bg-emerald-500 ring-2 ring-card" /> : null}
                  </span>
                  <div className="min-w-0">
                    <SheetTitle className="truncate text-[17px] font-bold leading-snug">{title}</SheetTitle>
                    <SheetDescription className="mt-1 text-[13.5px]">{online ? "نشط الآن" : "محادثة خاصة"}</SheetDescription>
                  </div>
                </div>
                <Link to="/profile/$userId" params={{ userId }} onClick={() => setMenuOpen(false)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start text-[16px] font-semibold active:bg-muted">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary-strong"><UserRound className="size-5" /></span>
                  <span className="flex-1">عرض الملف الشخصي</span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
                {blockable ? <button type="button" className={"flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start text-[16px] font-semibold active:bg-muted " + (blocked ? "" : "text-destructive")} onClick={() => blocked ? blockMutation.mutate(false) : (setMenuOpen(false), setConfirmBlock(true))}>
                  <span className={"flex size-10 shrink-0 items-center justify-center rounded-full " + (blocked ? "bg-accent text-primary-strong" : "bg-destructive/10 text-destructive")}>{blocked ? <ShieldCheck className="size-5" /> : <Ban className="size-5" />}</span>
                  {blocked ? "إلغاء حظر المستخدم" : "حظر المستخدم"}
                </button> : null}
              </SheetContent>
            </Sheet>
          </div>
        </header>
        <main className="flex-1 space-y-3 overflow-y-auto px-3 pb-4">
          {messages[0]?.created_at ? <p className="py-2 text-center text-[12.5px] tabular-nums text-muted-foreground">{new Date(messages[0].created_at).toLocaleDateString("ar-EG", { day: "numeric", month: "long" })}</p> : null}
          {messages.map((message, index) => {
            const body = String(message.body ?? message.content ?? message.message ?? "");
            const mine = String(message.sender_id ?? message.from_user_id ?? "") === currentUserId;
            if (message.message_type === "system" || message.sender_id === "system") return <p key={String(message.id ?? index)} className="px-6 py-2 text-center text-[13.5px] leading-relaxed text-muted-foreground">{body}</p>;
            return <div key={String(message.id ?? index)} className={"flex items-start gap-2 " + (mine ? "flex-row-reverse" : "")}>
              {!mine && <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-300 to-indigo-500 text-white">{avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : title.slice(0,1)}</span>}
              <p className={"max-w-[75%] break-words rounded-3xl px-4 py-2.5 text-[16px] leading-[1.7] shadow-soft " + (mine ? "rounded-es-md bg-gradient-primary text-primary-foreground" : "rounded-ss-md bg-card text-foreground")}>{body}</p>
            </div>;
          })}
          {chatQuery.isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">جارٍ تحميل المحادثة…</p> : null}
          <div ref={endRef} />
        </main>
        {blocked ? (
          <div className="sticky bottom-0 flex items-center justify-between gap-3 bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <p className="text-[14.5px] text-muted-foreground">لقد حظرت هذا المستخدم.</p>
            <button type="button" onClick={() => blockMutation.mutate(false)} className="h-10 shrink-0 rounded-full bg-card px-5 text-[14.5px] font-bold text-primary-strong shadow-soft">إلغاء الحظر</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="sticky bottom-0 flex items-center gap-1 bg-background px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
            <button type="button" aria-label="رسالة صوتية" className={iconButton}><Mic className="size-6" /></button>
            <button type="button" aria-label="إرسال صورة" className={iconButton}><Image className="size-6" /></button>
            <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-card ps-4 pe-2 shadow-soft">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="قُل شيء" aria-label="اكتب رسالة" className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-hidden placeholder:text-muted-foreground" />
              <Smile className="size-6 shrink-0 text-foreground" />
            </label>
            {text.trim() ? <button type="submit" disabled={mutation.isPending} aria-label="إرسال" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95 disabled:opacity-50"><SendHorizontal className="size-5 rtl:-scale-x-100" /></button> : <><button type="button" aria-label="ألعاب" className={iconButton}><Gamepad2 className="size-6" /></button><button type="button" aria-label="هدية" className={iconButton}><Gift className="size-6" /></button></>}
          </form>
        )}
      </div>
      <AlertDialog open={confirmBlock} onOpenChange={setConfirmBlock}>
        <AlertDialogContent className="max-w-[340px] rounded-3xl">
          <AlertDialogHeader className="text-start sm:text-start">
            <AlertDialogTitle>حظر {title}؟</AlertDialogTitle>
            <AlertDialogDescription>لن تتمكن من مراسلته حتى تلغي الحظر. يمكنك إلغاء الحظر في أي وقت.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 flex-1 rounded-full">إلغاء</AlertDialogCancel>
            <AlertDialogAction className="flex-1 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => blockMutation.mutate(true)}>حظر</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
