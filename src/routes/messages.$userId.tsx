import { createFileRoute, Link } from "@tanstack/react-router";
import { Image, Mic, SendHorizontal, Smile } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ChatMenu } from "@/components/messenger-demo-menu";
import { Avatar, Presence, RoomBadge, Screen, TopBar } from "@/components/messenger-demo-ui";
import { loadChat, nowTime, sendChatAttachment, sendMessage, unblockUser, useChatStore } from "@/lib/messenger-demo-store";
import { cn } from "@/lib/utils";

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
  const { friends, chats, blocked } = useChatStore();
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);\n  const imageInputRef = useRef<HTMLInputElement>(null);\n  const recorderRef = useRef<MediaRecorder | null>(null);\n  const [emojiOpen, setEmojiOpen] = useState(false);\n  const [recording, setRecording] = useState(false);
  const person = friends.find((f) => f.id === id);
  const messages = chats[id] ?? [];
  const count = messages.length;\n  const emojis = ["😀", "😂", "😍", "🥰", "😘", "❤️", "🔥", "👏", "😭", "👍", "🎉", "🤍"];

  useEffect(() => {
    void loadChat(id).catch((error) => toast.error(error instanceof Error ? error.message : "تعذّر تحميل المحادثة"));
  }, [id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [count]);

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

  const isBlocked = blocked.includes(person.id);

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
        title={person.name}
        subtitle={<Presence person={person} />}
        end={
          <>
            {person.room && <RoomBadge room={person.room} className="me-1.5" />}
            <ChatMenu person={person} blocked={isBlocked} />
          </>
        }
      />

      <main className="flex-1 space-y-3 px-3 pb-4">
        <p className="py-2 text-center text-[12.5px] tabular-nums text-muted-foreground">
          {messages[0]?.time}
        </p>
        {messages.map((m) =>
          m.from === "note" ? (
            <p key={m.id} className="px-6 py-2 text-center text-[13.5px] leading-relaxed text-muted-foreground">
              {m.text}
            </p>
          ) : (
            <div
              key={m.id}
              className={cn("flex items-start gap-2", m.from === "me" && "flex-row-reverse")}
            >
              {m.from === "them" && <Avatar person={person} className="size-10 text-lg" />}
              <p
                className={cn(
                  "max-w-[75%] break-words rounded-3xl px-4 py-2.5 text-[16px] leading-[1.7] shadow-soft",
                  m.from === "me"
                    ? "rounded-es-md bg-gradient-primary text-primary-foreground"
                    : "rounded-ss-md bg-card text-foreground",
                )}
              >
                {m.text}
              </p>
            </div>
          ),
        )}
        <div ref={endRef} />
      </main>

      {isBlocked ? (
        <div className="sticky bottom-0 flex items-center justify-between gap-3 bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <p className="text-[14.5px] text-muted-foreground">لقد حظرت هذا المستخدم.</p>
          <button
            type="button"
            onClick={async () => {
              try {
                await unblockUser(person.id);
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "تعذّر إلغاء الحظر");
              }
            }}
            className="h-10 shrink-0 rounded-full bg-card px-5 text-[14.5px] font-bold text-primary-strong shadow-soft"
          >
            إلغاء الحظر
          </button>
        </div>
      ) : (
      <form
        onSubmit={onSubmit}
        className="sticky bottom-0 flex items-center gap-1 bg-background px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2"
      >
        <button type="button" aria-label="رسالة صوتية" className={iconButton}>
          <Mic className="size-6" />
        </button>
        <button type="button" aria-label="إرسال صورة" className={iconButton}>
          <Image className="size-6" />
        </button>
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-card ps-4 pe-2 shadow-soft">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="قُل شيء"
            aria-label="اكتب رسالة"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-hidden placeholder:text-muted-foreground"
          />
          <button type="button" aria-label="الإيموجي" onClick={() => setEmojiOpen((open) => !open)}><Smile className="size-6 shrink-0 text-foreground" /></button>
        </label>
        {emojiOpen && (\n          <div className="absolute bottom-[calc(100%+0.5rem)] end-3 z-20 grid grid-cols-6 gap-2 rounded-2xl bg-card p-3 shadow-xl">\n            {emojis.map((emoji) => <button key={emoji} type="button" className="text-2xl" onClick={() => { setText((value) => value + emoji); setEmojiOpen(false); }}>{emoji}</button>)}\n          </div>\n        )}\n        {text.trim() ? (
          <button
            type="submit"
            aria-label="إرسال"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95"
          >
            <SendHorizontal className="size-5 rtl:-scale-x-100" />
          </button>
        ) : (
          <>
            <button type="button" aria-label="ألعاب" className={iconButton}>
              <Gamepad2 className="size-6" />
            </button>
            <button type="button" aria-label="هدية" className={iconButton}>
              <Gift className="size-6" />
            </button>
          </>
        )}
      </form>
      )}
    </Screen>
  );
}
