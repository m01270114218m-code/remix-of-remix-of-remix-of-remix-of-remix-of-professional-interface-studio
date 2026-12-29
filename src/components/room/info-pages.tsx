import { Ban, Check, ChevronLeft, ChevronRight, Crown, Heart, Lock, ShieldCheck, ShieldOff, Users, Clock } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { isValidPassword } from "@/lib/room";
import { ProfileAvatar } from "@/components/rooms/bits";
import { cn } from "@/lib/utils";

import { TAG_STYLES, type MemberTag } from "./data";

export type RoomInfoState = { name: string; topic: string; notice: string; isPrivate: boolean };
export type Member = { id: string; publicId?: string | number | null; name: string; img: string; owner: boolean; followsRoom?: boolean };
export type KickedMember = Member & { kickedAt: string; expiresAt: string | null; durationMinutes: number | null };

export function tagClass(tag: MemberTag) {
  return TAG_STYLES.find((s) => s.id === tag.style)?.cls ?? "member-badge";
}

export function TagBadge({ tag, className }: { tag: MemberTag; className?: string }) {
  return <span className={cn("inline-block rounded-full px-2 text-[9px] leading-[14px] text-primary-foreground", tagClass(tag), className)}>{tag.text}</span>;
}

function Shell({ title, onBack, children, fullScreen = false }: { title: string; onBack: () => void; children: ReactNode; fullScreen?: boolean }) {
  return (
    <div role="dialog" aria-label={title} className={cn(fullScreen ? "fixed inset-0 z-[500]" : "absolute inset-0 z-50", "flex flex-col bg-sheet text-sheet-foreground")}>
      <header className="relative flex h-14 shrink-0 items-center justify-center">
        <button type="button" aria-label="رجوع" onClick={onBack} className="absolute start-4"><ChevronRight className="size-7" /></button>
        <h1 className="text-xl font-bold">{title}</h1>
      </header>
      <div className="no-scrollbar min-h-0 flex-1 touch-pan-y overscroll-contain overflow-y-auto">{children}</div>
    </div>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="border-t-8 border-sheet-line first:border-t-0">{children}</div>;
}

function InfoRow({ label, value, onClick, children }: { label: string; value?: string; onClick?: () => void; children?: ReactNode }) {
  const body = (
    <>
      <span className="shrink-0 text-lg">{label}</span>
      <span className="flex min-w-0 items-center gap-2 text-sheet-muted">
        {children ?? <span className="truncate text-sm">{value}</span>}
        {onClick && <ChevronLeft className="size-5 shrink-0" aria-hidden />}
      </span>
    </>
  );
  const cls = "flex min-h-14 w-full items-center justify-between gap-4 px-5 py-3 text-start";
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-sheet-foreground/50 px-8">
      <button type="button" aria-label="إغلاق" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div role="dialog" aria-label={label} className="relative w-full animate-pop-in rounded-xl bg-sheet p-5 text-sheet-foreground">
        {children}
      </div>
    </div>
  );
}

const dialogButtons = (onClose: () => void, confirm: string, disabled = false) => (
  <div className="mt-5 flex gap-2">
    <button type="button" onClick={onClose} className="flex-1 rounded-lg bg-sheet-line py-2 text-sheet-muted">إلغاء</button>
    <button type="submit" disabled={disabled} className="flex-1 rounded-lg bg-primary py-2 text-primary-foreground disabled:opacity-45">{confirm}</button>
  </div>
);

/** Shared four-digit password surface used for both entry and room settings. */
function SharedRoomPasswordCard({
  title, roomName, coverUrl, error, onSubmit, onCancel,
}: {
  title: string; roomName?: string; coverUrl?: string | null; error?: string | null;
  onSubmit: (password: string) => void; onCancel: () => void;
}) {
  const length = 4;
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length }, () => ""));
  const [attempt, setAttempt] = useState(0);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const complete = digits.every(Boolean);
  const normalized = (raw: string) => raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
  const fill = (index: number, raw: string) => {
    const incoming = normalized(raw).slice(0, length - index);
    if (!incoming) return;
    setDigits((previous) => previous.map((digit, i) => incoming[i - index] ?? digit));
    inputs.current[Math.min(index + incoming.length, length - 1)]?.focus();
  };
  const submit = () => {
    const password = digits.join("");
    if (!isValidPassword(password)) return;
    onSubmit(password);
    setDigits(Array.from({ length }, () => ""));
    setAttempt((value) => value + 1);
    inputs.current[0]?.focus();
  };
  useEffect(() => {
    if (complete) submit();
  }, [complete, digits]);
  useEffect(() => {
    if (error) setAttempt((value) => value + 1);
  }, [error]);
  return (
    <section dir="rtl" className="relative z-10 w-full max-w-sm rounded-[2rem] bg-card px-6 pb-7 pt-8 text-card-foreground shadow-[0_20px_50px_-20px_rgba(0,0,0,.45)]">
      <h2 className="text-center text-xl font-semibold">{title}</h2>
      {roomName ? <p className="mt-1 truncate text-center text-sm text-muted-foreground">{roomName}</p> : null}
      {coverUrl ? <img src={coverUrl} alt="" className="mx-auto mt-4 size-14 rounded-xl object-cover" /> : null}
      <div key={attempt} dir="ltr" aria-busy={complete} className={`mt-7 flex justify-center gap-2.5 ${error ? "animate-shake" : ""}`}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => { inputs.current[index] = element; }}
            value={digit}
            onChange={(event) => fill(index, event.target.value.slice(-1))}
            onKeyDown={(event) => {
              if (event.key !== "Backspace") return;
              event.preventDefault();
              const target = digit === "" ? index - 1 : index;
              if (target >= 0) {
                setDigits((previous) => previous.map((item, i) => i === target ? "" : item));
                inputs.current[target]?.focus();
              }
            }}
            onPaste={(event) => {
              event.preventDefault();
              fill(index, event.clipboardData.getData("text"));
            }}
            onFocus={(event) => event.currentTarget.select()}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus={index === 0}
            aria-label={`الرقم ${index + 1}`}
            aria-invalid={!!error}
            className="h-14 w-11 min-w-0 rounded-lg bg-muted text-center text-2xl text-foreground caret-primary outline-hidden transition focus:ring-2 focus:ring-primary aria-invalid:bg-destructive/10 aria-invalid:ring-2 aria-invalid:ring-destructive"
          />
        ))}
      </div>
      {error ? <p role="alert" className="mt-3 text-center text-sm text-destructive">{error}</p> : null}
      <button type="button" onClick={onCancel} className="mx-auto mt-5 block py-2 text-sm text-muted-foreground">إلغاء والعودة</button>
    </section>
  );
}

export function RoomEntryPasswordDialog({ roomName, coverUrl, error, onSubmit, onCancel }: { roomName: string; coverUrl?: string | null; error: string | null; onSubmit: (password: string) => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[462] flex items-center justify-center bg-black/[0.12] px-4 py-6 backdrop-blur-[2px]">
      <SharedRoomPasswordCard title="دخول الغرفة" roomName={roomName} coverUrl={coverUrl} error={error} onSubmit={onSubmit} onCancel={onCancel} />
    </div>
  );
}

/** Uses the same password surface when the owner sets a room password. */
export function PasswordDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: (password: string) => void }) {
  return (
    <div className="fixed inset-0 z-[460] flex items-center justify-center bg-black/[0.12] px-4 py-6 backdrop-blur-[2px]">
      <SharedRoomPasswordCard title="تعيين كلمة مرور" onSubmit={onConfirm} onCancel={onClose} />
    </div>
  );
}

function MemberRow({ m, tag, admin, children, onOpen }: { m: Member; tag: MemberTag; admin?: boolean; children?: ReactNode; onOpen?: () => void }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <button type="button" onClick={onOpen} disabled={!onOpen} aria-label={`فتح ملف ${m.name}`} className="shrink-0 rounded-full disabled:cursor-default"><ProfileAvatar userId={m.id} src={m.img} className="size-12 rounded-full" /></button>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5 text-base" dir="auto"><span className="truncate">{m.name}</span>{m.followsRoom ? <Heart className="size-3.5 shrink-0 fill-current text-like" aria-label="يتابع هذه الغرفة" /> : null}</p>
        <p className="mt-1 flex items-center gap-2">
          {m.owner ? (
            <span aria-label="صاحب الغرفة" title="صاحب الغرفة" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-amber-200/90 bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 text-amber-950 shadow-[0_1px_5px_rgba(180,120,20,.4)]">
              <Crown className="size-3.5 fill-current" aria-hidden />
            </span>
          ) : (
            <span aria-label="عضو" title="عضو" className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-sky-200/80 bg-gradient-to-br from-sky-300 via-blue-500 to-indigo-700 text-white shadow-[0_1px_5px_rgba(30,90,180,.35)]">
              <ShieldCheck className="size-3.5" aria-hidden />
            </span>
          )}
          {admin && <span aria-label="مشرف" title="مشرف" className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-violet-200/80 bg-gradient-to-br from-violet-300 to-indigo-700 text-white"><ShieldCheck className="size-3" aria-hidden /></span>}
          <span className="text-[10px] text-sheet-muted" dir="ltr">ID:{m.publicId ?? "—"}</span>
        </p>
      </div>
      {children}
    </li>
  );
}

function Empty({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-sm text-sheet-muted">
      {icon}
      {children}
    </div>
  );
}

export function RoomInfo({
  info,
  level,
  roomUid,
  coverUrl,
  members,
  banned,
  admins,
  canManageMembers,
  canEditRoom,
  tag,
  onChange,
  onClose,
  onBackground,
  onCover,
  onPrivate,
  onBan,
  onUnban,
  onTag,
  onMemberClick,
  isOwner,
  kickedMembers,
  onUnkick,
  initialView = "main",
}: {
  info: RoomInfoState;
  level: number;
  roomUid: string | number | null;
  coverUrl: string | null;
  members: Member[];
  banned: Member[];
  admins: string[];
  canManageMembers: boolean;
  canEditRoom: boolean;
  tag: MemberTag;
  onChange: (i: RoomInfoState) => void;
  onClose: () => void;
  onBackground: () => void;
  onCover: (file: File) => void;
  onPrivate: (on: boolean) => void;
  onBan: (id: string) => void;
  onUnban: (id: string) => void;
  onTag: (tag: MemberTag) => void;
  onMemberClick: (member: Member) => void;
  isOwner: boolean;
  kickedMembers: KickedMember[];
  onUnkick: (id: string) => void;
  initialView?: "main" | "members";
}) {
  const [view, setView] = useState<"main" | "members" | "tag" | "bans" | "kicks">(initialView);
  const [edit, setEdit] = useState<null | { key: "name" | "topic" | "notice"; label: string; value: string }>(null);
  const [askBan, setAskBan] = useState<Member | null>(null);
  const [draftTag, setDraftTag] = useState(tag);
  const fileRef = useRef<HTMLInputElement>(null);
  const back = () => setView("main");

  if (view === "members") {
    return (
      <Shell title="قائمة الأعضاء" onBack={onClose} fullScreen>
        <p className="flex items-center gap-1.5 px-5 pb-1 text-xs text-sheet-muted">
          <Users className="size-4" aria-hidden /> <span>{members.length} عضو</span>
        </p>
        <div className="no-scrollbar flex shrink-0 gap-3 overflow-x-auto overscroll-x-contain px-4 py-3 touch-pan-x" aria-label="التنقل بين أعضاء الغرفة">
          {members.map((member) => (
            <button key={member.id} type="button" onClick={() => onMemberClick(member)} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
              <span className={cn("relative block size-12 rounded-full p-[2px]", member.owner ? "bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-800" : "bg-gradient-to-br from-sky-300 via-blue-500 to-indigo-700")}>
                <ProfileAvatar userId={member.id} src={member.img} className="size-full rounded-full border-2 border-sheet object-cover" />
                {member.owner ? <Crown className="absolute -bottom-1 -end-1 size-4 rounded-full bg-amber-300 p-[2px] text-amber-950" aria-label="صاحب الغرفة" /> : null}
              </span>
              <span className="w-full truncate text-center text-[10px] text-sheet-muted">{member.name}</span>
            </button>
          ))}
        </div>
        <Group>
          <ul className="divide-y divide-sheet-line">
            {members.map((m) => (
              <MemberRow key={m.id} m={m} tag={tag} admin={admins.includes(m.id)} onOpen={() => onMemberClick(m)}>
                {canManageMembers && !m.owner && (
                  <button
                    type="button"
                    aria-label={`حظر ${m.name}`}
                    onClick={() => setAskBan(m)}
                    className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs text-destructive ring-1 ring-destructive/60"
                  >
                    <Ban className="size-3.5" aria-hidden /> حظر
                  </button>
                )}
              </MemberRow>
            ))}
          </ul>
        </Group>
        {askBan && (
          <Dialog label="حظر العضو" onClose={() => setAskBan(null)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onBan(askBan.id);
                setAskBan(null);
              }}
            >
              <p className="text-center text-base leading-relaxed">
                هل تريد حظر <bdi className="font-bold">{askBan.name}</bdi>؟ سيخرج من الغرفة ولن يستطيع الدخول.
              </p>
              {dialogButtons(() => setAskBan(null), "حظر")}
            </form>
          </Dialog>
        )}
      </Shell>
    );
  }

  if (view === "bans" && isOwner) {
    return (
      <Shell title="قائمة الحظر" onBack={back}>
        {banned.length === 0 ? (
          <Empty icon={<ShieldOff className="size-12" aria-hidden />}>لا يوجد أحد في قائمة الحظر</Empty>
        ) : (
          <Group>
            <ul className="divide-y divide-sheet-line">
              {banned.map((m) => (
                <MemberRow key={m.id} m={m} tag={tag}>
                  {canManageMembers ? <button
                    type="button"
                    aria-label={`إلغاء حظر ${m.name}`}
                    onClick={() => onUnban(m.id)}
                    className="shrink-0 rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground"
                  >
                    إلغاء الحظر
                  </button> : null}
                </MemberRow>
              ))}
            </ul>
          </Group>
        )}
      </Shell>
    );
  }

  if (view === "kicks" && isOwner) {
    const durationLabel = (minutes: number | null) => minutes === null ? "دائم" : minutes === 60 ? "ساعة" : minutes === 1440 ? "يوم" : minutes === 2880 ? "يومين" : "محدد";
    return (
      <Shell title="قائمة الطرد" onBack={back}>
        {kickedMembers.length === 0 ? (
          <Empty icon={<Clock className="size-12" aria-hidden />}>لا يوجد أعضاء مطرودون حالياً</Empty>
        ) : (
          <Group>
            <ul className="divide-y divide-sheet-line">
              {kickedMembers.map((m) => (
                <MemberRow key={m.id} m={m} tag={tag}>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[11px] text-sheet-muted">{durationLabel(m.durationMinutes)}</span>
                    <button type="button" onClick={() => onUnkick(m.id)} className="rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground">إلغاء الطرد</button>
                  </div>
                </MemberRow>
              ))}
            </ul>
          </Group>
        )}
      </Shell>
    );
  }

  if (view === "tag") {
    const text = draftTag.text.trim();
    return (
      <Shell title="علامة العضو" onBack={back}>
        <form
          className="space-y-4 px-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text) return;
            onTag({ ...draftTag, text });
            back();
          }}
        >
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-sheet-line py-6">
            <span className="text-xs text-sheet-muted">هكذا تظهر العلامة بجانب اسم العضو</span>
            <TagBadge tag={{ ...draftTag, text: text || "…" }} className="px-3 text-xs leading-5" />
          </div>
          <div>
            <label htmlFor="tag-text" className="text-base">نص العلامة</label>
            <input
              id="tag-text"
              maxLength={16}
              value={draftTag.text}
              onChange={(e) => setDraftTag({ ...draftTag, text: e.target.value })}
              className="mt-2 w-full rounded-lg border border-sheet-line bg-sheet px-3 py-2 outline-hidden focus:border-primary"
            />
            <p className="mt-5 text-base">لون العلامة</p>
            <div role="radiogroup" aria-label="لون العلامة" className="mt-2 flex gap-3">
              {TAG_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={draftTag.style === s.id}
                  aria-label={s.label}
                  onClick={() => setDraftTag({ ...draftTag, style: s.id })}
                  className={cn("flex size-10 items-center justify-center rounded-full text-primary-foreground", s.cls, draftTag.style === s.id && "ring-2 ring-sheet-foreground ring-offset-2 ring-offset-sheet")}
                >
                  {draftTag.style === s.id && <Check className="size-5" strokeWidth={3} aria-hidden />}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" disabled={!text} className="block w-full rounded-full bg-primary py-3 text-base text-primary-foreground disabled:opacity-45">
            حفظ
          </button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell title="معلومات الغرفة" onBack={onClose}>
      {canEditRoom && <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="اختيار صورة الغرفة من المعرض"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onCover(f);
        }}
      />}
      <Group>
        <InfoRow label="غطاء الغرفة" onClick={canEditRoom ? () => fileRef.current?.click() : undefined}>
          {coverUrl ? (
            <img src={coverUrl} alt="صورة الغرفة" className="size-12 rounded object-cover" />
          ) : (
            <span className="flex size-12 items-center justify-center rounded bg-cover text-2xl text-primary-foreground">م</span>
          )}
        </InfoRow>
        <InfoRow label="الغرفةID" value={roomUid == null ? "—" : String(roomUid)} />
        <InfoRow label="اسم الغرفة" value={info.name} onClick={canEditRoom ? () => setEdit({ key: "name", label: "اسم الغرفة", value: info.name }) : undefined} />
        <InfoRow label="مستوى الغرفة" value={`Lv.${level}`} />
      </Group>
      <Group>
        <InfoRow label="إعلان الغرفة" value={info.notice} onClick={canEditRoom ? () => setEdit({ key: "notice", label: "إعلان الغرفة", value: info.notice }) : undefined} />
        <InfoRow label="نمط الغرفة" value="غرفة الدردشة" />
        <InfoRow label="موضوع الغرفة" value={info.topic} onClick={canEditRoom ? () => setEdit({ key: "topic", label: "موضوع الغرفة", value: info.topic }) : undefined} />
        <InfoRow label="خلفية الغرفة" onClick={canEditRoom ? onBackground : undefined} />
        <InfoRow label="غرفة خاصة">
          {info.isPrivate && <span className="flex items-center gap-1 text-xs"><Lock className="size-3.5" aria-hidden /> مقفلة بكلمة مرور</span>}
          {canEditRoom ? <button
            type="button"
            role="switch"
            aria-checked={info.isPrivate}
            aria-label="غرفة خاصة"
            onClick={() => onPrivate(!info.isPrivate)}
            className={cn("flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors", info.isPrivate ? "justify-end bg-primary" : "justify-start bg-sheet-line")}
          >
            <span className="size-6 rounded-full bg-sheet shadow" />
          </button> : <span className="text-xs text-sheet-muted">{info.isPrivate ? "مقفلة" : "عامة"}</span>}
        </InfoRow>
      </Group>
      <Group>
        <InfoRow label="قائمة الأعضاء" value={`${members.length} شخص`} onClick={() => setView("members")} />
        <InfoRow
          label="علامة العضو"
          onClick={canEditRoom ? () => {
            setDraftTag(tag);
            setView("tag");
          } : undefined}
        >
          <TagBadge tag={tag} />
        </InfoRow>
        <InfoRow label="دولة الغرفة" value="الجزائر 🇩🇿" />
        {isOwner && <InfoRow label="قائمة الحظر" value={banned.length ? `${banned.length} شخص` : ""} onClick={() => setView("bans")} />}
        {isOwner && <InfoRow label="قائمة الطرد" value={kickedMembers.length ? `${kickedMembers.length} شخص` : ""} onClick={() => setView("kicks")} />}
      </Group>

      {edit && (
        <Dialog label={edit.label} onClose={() => setEdit(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = edit.value.trim();
              if (edit.key !== "notice" && !v) return;
              onChange({ ...info, [edit.key]: v.slice(0, 80) });
              setEdit(null);
            }}
          >
            <label className="block text-lg font-bold" htmlFor="room-edit">{edit.label}</label>
            <input
              id="room-edit"
              autoFocus
              maxLength={80}
              value={edit.value}
              onChange={(e) => setEdit({ ...edit, value: e.target.value })}
              className="mt-3 w-full rounded-lg border border-sheet-line bg-sheet px-3 py-2 outline-hidden focus:border-primary"
            />
            {dialogButtons(() => setEdit(null), "حفظ")}
          </form>
        </Dialog>
      )}
    </Shell>
  );
}
