import { Ban, Check, ChevronLeft, ChevronRight, Crown, Heart, Lock, ShieldOff, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { isValidPassword } from "@/lib/room";
import { ProfileAvatar } from "@/components/rooms/bits";
import { cn } from "@/lib/utils";

import { TAG_STYLES, type MemberTag } from "./data";

export type RoomInfoState = { name: string; topic: string; notice: string; isPrivate: boolean };
export type Member = { id: string; name: string; img: string; owner: boolean; followsRoom?: boolean };

export function tagClass(tag: MemberTag) {
  return TAG_STYLES.find((s) => s.id === tag.style)?.cls ?? "member-badge";
}

export function TagBadge({ tag, className }: { tag: MemberTag; className?: string }) {
  return <span className={cn("inline-block rounded-full px-2 text-[9px] leading-[14px] text-primary-foreground", tagClass(tag), className)}>{tag.text}</span>;
}

function Shell({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="absolute inset-0 z-50 flex flex-col bg-sheet text-sheet-foreground">
      <header className="relative flex h-14 shrink-0 items-center justify-center">
        <button type="button" aria-label="رجوع" onClick={onBack} className="absolute start-4"><ChevronRight className="size-7" /></button>
        <h1 className="text-xl font-bold">{title}</h1>
      </header>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">{children}</div>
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

/** Password gate shown before a visitor is admitted to a private room. */
export function RoomEntryPasswordDialog({ roomName, coverUrl, error, onSubmit, onCancel }: { roomName: string; coverUrl?: string | null; error: string | null; onSubmit: (password: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState("");
  return (
    <section className="relative w-full max-w-[342px] overflow-hidden rounded-[30px] border border-white/25 bg-slate-950/[0.10] px-6 pb-6 pt-7 text-white shadow-[0_24px_90px_rgba(0,0,0,.24)] backdrop-blur-[22px]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[30px] bg-gradient-to-br from-white/[0.12] via-transparent to-white/[0.025]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-100/90 to-transparent" />
      <div className="relative mx-auto mb-4 size-[68px] overflow-hidden rounded-[21px] border border-white/35 bg-white/[0.06] shadow-[0_8px_28px_rgba(0,0,0,.2)]">
        {coverUrl ? <img src={coverUrl} alt="" className="size-full object-cover" /> : <div className="grid size-full place-items-center"><Lock className="size-7 text-amber-100" aria-hidden /></div>}
      </div>
      <p className="relative text-center text-[10px] font-bold tracking-[.22em] text-amber-100/90">غرفة خاصة</p>
      <h1 className="relative mt-2 truncate text-center text-xl font-black drop-shadow">{roomName}</h1>
      <p className="relative mt-2 text-center text-[13px] leading-6 text-white/85">هذه الغرفة محمية. أدخل كلمة المرور الصحيحة للانضمام.</p>
      <form className="relative mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); if (isValidPassword(value)) { onSubmit(value); setValue(""); } }}>
        <label className="block text-center text-xs font-semibold text-white/85" htmlFor="room-entry-password">كلمة مرور الغرفة</label>
        <input
          id="room-entry-password"
          autoFocus
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          dir="ltr"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
          aria-label="كلمة مرور الغرفة"
          placeholder="••••"
          className="w-full rounded-none border-0 border-b border-white/55 bg-transparent px-2 py-3 text-center text-[32px] font-black tracking-[0.72em] text-white outline-none placeholder:text-white/55 focus:border-amber-100 focus:shadow-[0_8px_16px_-14px_rgba(255,230,170,.9)]"
        />
        {error && <p role="alert" className="rounded-xl border border-rose-200/25 bg-rose-950/15 px-3 py-2 text-center text-xs font-semibold leading-5 text-rose-100">{error}</p>}
        <button type="submit" disabled={!isValidPassword(value)} className="w-full rounded-full border border-amber-100/55 bg-gradient-to-b from-amber-100/95 to-amber-400/95 py-3 font-black text-[#2a1b08] shadow-[0_8px_24px_rgba(217,160,55,.22)] transition active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-45">دخول الغرفة</button>
        <button type="button" onClick={onCancel} className="w-full py-2 text-sm font-semibold text-white/85 transition hover:text-white">إلغاء والعودة لقائمة الغرف</button>
      </form>
    </section>
  );
}

/** Asks for the four-digit password that locks the room. */
export function PasswordDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: (password: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <Dialog label="كلمة مرور الغرفة" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isValidPassword(value)) onConfirm(value);
        }}
      >
        <Lock className="mx-auto size-9 text-primary" aria-hidden />
        <label htmlFor="room-password" className="mt-2 block text-center text-base font-bold">كلمة مرور الغرفة</label>
        <p className="mt-1 text-center text-xs text-sheet-muted">اكتب 4 أرقام. لن يدخل الغرفة إلا من يعرفها.</p>
        <input
          id="room-password"
          autoFocus
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          dir="ltr"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className="mt-4 w-full rounded-lg border border-sheet-line bg-sheet py-2.5 text-center text-2xl font-bold tracking-[0.5em] outline-hidden focus:border-primary"
        />
        {dialogButtons(onClose, "قفل الغرفة", !isValidPassword(value))}
      </form>
    </Dialog>
  );
}

function MemberRow({ m, tag, admin, children }: { m: Member; tag: MemberTag; admin?: boolean; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <ProfileAvatar userId={m.id} src={m.img} className="size-12 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5 text-base" dir="auto"><span className="truncate">{m.name}</span>{m.followsRoom ? <Heart className="size-3.5 shrink-0 fill-current text-like" aria-label="يتابع هذه الغرفة" /> : null}</p>
        <p className="mt-1 flex items-center gap-2">
          {m.owner ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 text-[9px] leading-[14px] text-primary-foreground">
              <Crown className="size-2.5" aria-hidden /> صاحب الغرفة
            </span>
          ) : (
            <TagBadge tag={tag} />
          )}
          {admin && <span className="rounded-full bg-primary px-2 text-[9px] leading-[14px] text-primary-foreground">مشرف</span>}
          <span className="text-[10px] text-sheet-muted" dir="ltr">ID:{m.id}</span>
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
}: {
  info: RoomInfoState;
  level: number;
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
}) {
  const [view, setView] = useState<"main" | "members" | "tag" | "bans">("main");
  const [edit, setEdit] = useState<null | { key: "name" | "topic" | "notice"; label: string; value: string }>(null);
  const [askBan, setAskBan] = useState<Member | null>(null);
  const [draftTag, setDraftTag] = useState(tag);
  const fileRef = useRef<HTMLInputElement>(null);
  const back = () => setView("main");

  if (view === "members") {
    return (
      <Shell title="قائمة الأعضاء" onBack={back}>
        <p className="flex items-center gap-1.5 px-5 pb-1 text-xs text-sheet-muted">
          <Users className="size-4" aria-hidden /> <span>{members.length} عضو</span>
        </p>
        <Group>
          <ul className="divide-y divide-sheet-line">
            {members.map((m) => (
              <MemberRow key={m.id} m={m} tag={tag} admin={admins.includes(m.id)}>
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

  if (view === "bans") {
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
        <InfoRow label="الغرفةID" value="1016349" />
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
        <InfoRow label="قائمة الحظر" value={banned.length ? `${banned.length} شخص` : ""} onClick={() => setView("bans")} />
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
