import { createFileRoute, Link } from "@tanstack/react-router";
import { Image, Mic, SendHorizontal, Smile, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { ChatMenu } from "@/components/messenger-demo-menu";
import { Avatar, Presence, RoomBadge, Screen, TopBar } from "@/components/messenger-demo-ui";
import { fetchChatPerson, getChatBlockStatus, areMutualFriends, loadChat, nowTime, sendChatAttachment, sendMessage, deleteChatMessage, unblockUser, useChatStore, type ChatBlockStatus, type Person } from "@/lib/messenger-demo-store";
import { cn } from "@/lib/utils";
import { useAuthUser } from "@/hooks/use-auth";
import { fetchBubble } from "@/lib/rooms-data";
import { UserDisplayName } from "@/components/rooms/bits";

export const Route = createFileRoute("/messages/$userId")({
  head: () => ({
    meta: [
      { title: "محادثة" },
      { name: "description", content: "محادثة خاصة مع صديق." },
      { property: "og:title", content: "محادثة" },
      { property: "og:description", content: "محادثة خاصة مع صديق." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

const iconButton =
  "flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-muted";

function ChatPage() {
  const { userId } = Route.useParams();
  const id = userId;
  const { user: currentUser } = useAuthUser();
  const { friends, chats, blocked } = useChatStore();
  const [text, setText] = useState("");
  const [resolvedPerson, setResolvedPerson] = useState<Person | null>(null);
  const [personLoading, setPersonLoading] = useState(true);
  const [blockStatus, setBlockStatus] = useState<ChatBlockStatus | null>(null);
  const [isMutualFriend, setIsMutualFriend] = useState(false);
  const [friendStatusLoaded, setFriendStatusLoaded] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const person = friends.find((f) => f.id === id) ?? resolvedPerson;
  const myBubble = useQuery({ queryKey: ["chat-bubble", currentUser?.id], queryFn: () => fetchBubble(currentUser!.id), enabled: !!currentUser?.id, staleTime: 30 * 60_000, refetchInterval: 45 * 60_000 });
  const theirBubble = useQuery({ queryKey: ["chat-bubble", person?.id ?? id], queryFn: () => fetchBubble(person?.id ?? id), enabled: !!(person?.id ?? id), staleTime: 30 * 60_000, refetchInterval: 45 * 60_000 });
  const chatId = person?.id ?? id;
  const messages = chats[chatId] ?? [];
  const count = messages.length;
  const emojis = ["😀", "😂", "😍", "🥰", "😘", "❤️", "🔥", "👏", "😭", "👍", "🎉", "🤍"];

  useEffect(() => {
    let active = true;
    setResolvedPerson(null);
    setPersonLoading(true);
    setBlockStatus(null);
    setIsMutualFriend(false);
    setFriendStatusLoaded(false);
    const known = friends.find((friend) => friend.id === id);
    const resolve = async (target: Person | null) => {
      if (!active) return;
      if (!target) { toast.error("تعذّر العثور على بيانات المستخدم"); setPersonLoading(false); return; }
      setResolvedPerson(target);
      setPersonLoading(false);
      try { const status = await getChatBlockStatus(target.id); if (active) setBlockStatus(status); }
      catch (error) { if (active) toast.error(error instanceof Error ? error.message : "تعذّر التحقق من حالة الحظر"); }
      try { const mutual = await areMutualFriends(target.id); if (active) { setIsMutualFriend(mutual); setFriendStatusLoaded(true); } }
      catch (error) { if (active) { setFriendStatusLoaded(true); toast.error(error instanceof Error ? error.message : "تعذّر التحقق من الصداقة"); } }
      try { await loadChat(target.id); }
      catch (error) { if (active) toast.error(error instanceof Error ? error.message : "تعذّر تحميل المحادثة"); }
    };
    if (known) void resolve(known);
    else void fetchChatPerson(id).then(resolve).catch((error) => { if (active) { setPersonLoading(false); toast.error(error instanceof Error ? error.message : "تعذّر تحميل بيانات المستخدم"); } });
    return () => { active = false; };
  }, [id, friends]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [count]);

  if (!person && personLoading) {
    return <Screen><TopBar title="محادثة" /><div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">جارٍ تحميل بيانات المستخدم…</div></Screen>;
  }
  if (!person) {
    return (
      <Screen>
        <TopBar title="محادثة" />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-muted-foreground">هذه المحادثة غير موجودة.</p>
          <Link to="/" className="rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground">
            العودة إلى الرسائل
          </Link>
        </div>
      </Screen>
    );
  }

  const isBlockedByMe = blocked.includes(person.id) || blockStatus?.blockedByMe === true;
  const isBlockedByThem = blockStatus?.blockedByThem === true;
  const isBlocked = isBlockedByMe || isBlockedByThem;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const message = text;
    if (!message.trim()) return;
    setText("");
    try {
      await sendMessage(person.id, message, nowTime());
    } catch (error) {
      setText(message);
      toast.error(error instanceof Error ? error.message : "تعذّر إرسال الرسالة");
    }
  };

  return (
    <Screen>
      <TopBar
        title={<UserDisplayName name={person.name} uid={person.id} className="inline text-base font-bold text-foreground" />}
        subtitle={
          <span className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[12px] font-medium text-muted-foreground">
            <Presence person={person} />
            {person.room ? <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2 py-1 text-[12px] font-medium text-primary-strong">الغرفة: <span className="max-w-[130px] truncate">{person.room}</span></span> : null}
          </span>
        }
        end={
          <>
            {person.room && <RoomBadge room={person.room} className="me-1.5" />}
            <ChatMenu person={person} blocked={isBlockedByMe} />
          </>
        }
      />

      <main className="flex-1 space-y-3 px-3 pb-4">
        <p className="py-2 text-center text-[12.5px] tabular-nums text-muted-foreground">
          {messages[0]?.time}
        </p>
        {messages.map((m) =>
          m.from === "note" ? (
            <p key={m.id} className="px-6 py-2 text-center text-[13.5px] leading-relaxed text-muted-foreground">{m.text}</p>
          ) : (
            <div key={m.id} className={cn("flex items-start gap-2", m.from === "me" && "flex-row-reverse")}>
              {m.from === "them" && <Avatar person={person} className="size-10 text-lg" /> }
              {m.type === "image" && m.mediaUrl ? (
                <img src={m.mediaUrl} alt="صورة مرسلة" loading="lazy" className="max-h-72 max-w-[75%] rounded-2xl object-contain shadow-soft" />
              ) : m.type === "audio" && m.mediaUrl ? (
                <audio controls preload="none" src={m.mediaUrl} className="max-w-[75%]" />
              ) : (
                <div
                  style={(m.from === "me" ? myBubble.data : theirBubble.data)?.url ? { backgroundImage: `url(${(m.from === "me" ? myBubble.data : theirBubble.data)!.url})`, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" } : undefined}
                  className={cn(
                    "w-fit min-w-[88px] max-w-[82%] rounded-[22px] border px-4 py-3 text-[15px] font-normal leading-[1.65] shadow-[0_3px_12px_rgba(15,23,42,0.08)] [overflow-wrap:anywhere]",
                    (m.from === "me" ? myBubble.data : theirBubble.data)?.url
                      ? "border-transparent bg-transparent"
                      : m.from === "me"
                        ? "rounded-es-md border-primary/10 bg-gradient-primary text-primary-foreground"
                        : "rounded-ss-md border-slate-200/80 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100",
                  )}
                >
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p>
                </div>
              )}
              {m.from === "me" ? (
                <button type="button" aria-label="حذف الرسالة لدى الجميع" title="حذف لدى الجميع" disabled={deletingMessageId === m.id}
                  onClick={() => setDeleteConfirmId(m.id)}
                  className="mt-2 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-40">
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </div>
          ),
        )}
        <div ref={endRef} />
      </main>

      {!isBlocked && friendStatusLoaded && !isMutualFriend ? (
        <div className="sticky bottom-0 bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"><div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-amber-950 shadow-sm" dir="rtl"><b className="block text-sm">لستما صديقين بعد</b><p className="mt-1 text-xs leading-6">تابع كل منكما الآخر لتتمكنا من بدء الدردشة وإرسال الرسائل والصور والتسجيلات الصوتية.</p></div></div>
      ) : null}
      {isBlocked ? (
        <div className="sticky bottom-0 flex items-center justify-between gap-3 bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <p className="text-[14.5px] text-muted-foreground">{isBlockedByMe ? "لقد حظرت هذا المستخدم." : "لا يمكنك مراسلة هذا المستخدم لأنه قام بحظرك."}</p>
          {isBlockedByMe ? <button
            type="button"
            onClick={async () => {
              try {
                await unblockUser(person.id);
                const status = await getChatBlockStatus(person.id);
                setBlockStatus(status);
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "تعذّر إلغاء الحظر");
              }
            }}
            className="h-10 shrink-0 rounded-full bg-card px-5 text-[14.5px] font-bold text-primary-strong shadow-soft"
          >
            إلغاء الحظر
          </button> : null}
        </div>
      ) : isMutualFriend ? (
      <form
        onSubmit={onSubmit}
        className="sticky bottom-0 relative flex items-center gap-1 bg-background px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2"
      >
        <button type="button" aria-label={recording ? "إيقاف التسجيل" : "تسجيل رسالة صوتية"} className={cn(iconButton, recording && "text-destructive")}
          onClick={async () => {
            if (recorderRef.current?.state === "recording") { recorderRef.current.stop(); return; }
            try {
              if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("التسجيل الصوتي غير مدعوم في هذا المتصفح");
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              const supportedType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
              const recorder = supportedType ? new MediaRecorder(stream, { mimeType: supportedType }) : new MediaRecorder(stream);
              recorderRef.current = recorder;
              const chunks: BlobPart[] = [];
              recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
              recorder.onstop = async () => {
                setRecording(false);
                stream.getTracks().forEach((track) => track.stop());
                try {
                  const type = recorder.mimeType || "audio/webm";
                  const extension = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
                  const file = new File([new Blob(chunks, { type })], "voice-" + Date.now() + "." + extension, { type });
                  await sendChatAttachment(person.id, file, "audio");
                } catch (error) { toast.error(error instanceof Error ? error.message : "تعذّر إرسال التسجيل"); }
              };
              recorder.start();
              setRecording(true);
            } catch (error) { toast.error(error instanceof Error ? error.message : "اسمح باستخدام الميكروفون لتسجيل رسالة صوتية"); }
          }}>
          <Mic className="size-6" />
        </button>
        <button type="button" aria-label="إرسال صورة" className={iconButton} onClick={() => imageInputRef.current?.click()}>
          <Image className="size-6" />
        </button>
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={async (event) => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (!file) return;
          try { await sendChatAttachment(person.id, file, "image"); }
          catch (error) { toast.error(error instanceof Error ? error.message : "تعذّر إرسال الصورة"); }
        }} />
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-card ps-4 pe-2 shadow-soft">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="قُل شيء"
            aria-label="اكتب رسالة"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-hidden placeholder:text-muted-foreground"
          />
        </label>
        <button type="button" aria-label="الإيموجي" onClick={() => setEmojiOpen((open) => !open)} className={iconButton}><Smile className="size-6 shrink-0 text-foreground" /></button>
        {emojiOpen && (
          <div className="absolute bottom-[calc(100%+0.5rem)] end-3 z-20 grid grid-cols-6 gap-2 rounded-2xl bg-card p-3 shadow-xl">
            {emojis.map((emoji) => <button key={emoji} type="button" className="text-2xl" onClick={() => { setText((value) => value + emoji); setEmojiOpen(false); }}>{emoji}</button>)}
          </div>
        )}
        {text.trim() ? (
          <button
            type="submit"
            aria-label="إرسال"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95"
          >
            <SendHorizontal className="size-5 rtl:-scale-x-100" />
          </button>
        ) : null}
      </form>
      ) : null}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => { if (!open) setDeleteConfirmId(null); }}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-[380px] rounded-[28px] border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl" dir="rtl">
          <AlertDialogHeader className="text-right">
            <div className="mb-2 grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600"><Trash2 className="size-6" /></div>
            <AlertDialogTitle className="text-lg font-black text-slate-900">حذف الرسالة لدى الطرفين</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-slate-600">هل توافق على حذف هذه الرسالة نهائيًا من المحادثة عندك وعند الطرف الآخر؟</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-5 flex-row gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-11 flex-1 rounded-full border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200">إلغاء</AlertDialogCancel>
            <AlertDialogAction disabled={!deleteConfirmId || deletingMessageId === deleteConfirmId} className="h-11 flex-1 rounded-full bg-rose-600 text-white hover:bg-rose-700" onClick={async () => {
              if (!deleteConfirmId) return;
              const messageId = deleteConfirmId;
              setDeletingMessageId(messageId);
              try { await deleteChatMessage(person.id, messageId); toast.success("تم حذف الرسالة لدى الجميع"); }
              catch (error) { toast.error(error instanceof Error ? error.message : "تعذّر حذف الرسالة"); }
              finally { setDeletingMessageId(null); setDeleteConfirmId(null); }
            }}>تأكيد الحذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Screen>
  );
}
