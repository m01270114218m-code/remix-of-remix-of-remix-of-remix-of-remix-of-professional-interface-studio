import { MicOff, UserPlus } from "lucide-react";
import { ProfileAvatar } from "@/components/rooms/bits";

import type { Guest } from "./data";
import { Sheet } from "./panels";

/** The card listing everyone in the room who is not on the mic, to invite one of them onto a seat. */
export function InviteSheet({
  seatNo,
  people,
  onInvite,
  onClose,
}: {
  seatNo: number;
  people: Guest[];
  onInvite: (g: Guest) => void;
  onClose: () => void;
}) {
  return (
    <Sheet label="الدعوة على الميك" onClose={onClose} className="invite-surface max-h-[70%] px-3 pb-6 pt-3">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-foreground/20" />
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <h2 className="flex min-w-0 items-center gap-1.5 text-base font-bold text-gold">
          <UserPlus className="size-4 shrink-0" aria-hidden />
          <span className="truncate">الدعوة على الميك</span>
        </h2>
        <span className="vip-plate shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold">المقعد {seatNo}</span>
      </div>
      <p className="mb-2 px-1 text-[11px] text-foreground/60">
        في الغرفة وليسوا على الميك: <span dir="ltr">{people.length}</span>
      </p>
      {people.length === 0 ? (
        <div role="status" className="flex flex-col items-center gap-2 py-8 text-sm text-foreground/60">
          <MicOff className="size-8 text-gold/70" aria-hidden />
          كل من في الغرفة على الميك الآن
        </div>
      ) : (
        <ul className="space-y-2">
          {people.map((g) => (
            <li key={g.uid} className="invite-row grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-2xl p-2">
              <ProfileAvatar userId={g.uid} src={g.img} className="world-banner-photo size-11 shrink-0 rounded-full" />
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-bold">{g.name}</span>
                  <span className="vip-plate shrink-0 rounded-full px-1.5 text-[9px] font-black leading-4" dir="ltr">VIP{g.vip}</span>
                </div>
                <p className="mt-0.5 truncate text-[10px] text-foreground/60">
                  <span dir="ltr">UID:{g.uid}</span> · {g.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInvite(g)}
                aria-label={`دعوة ${g.name}`}
                className="vip-plate h-8 shrink-0 rounded-full px-4 text-xs font-black"
              >
                دعوة
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
