import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** The app's confirmation card: maroon panel, golden winged crest, two stacked amber buttons. */
export function ConfirmCard({
  open,
  onOpenChange,
  message,
  note,
  confirmLabel,
  cancelLabel = "افكر",
  onConfirm,
  confirmDisabled = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: ReactNode;
  note?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  confirmDisabled?: boolean;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="block w-[calc(100vw-3.5rem)] max-w-[22rem] gap-0 border-0 bg-transparent p-0 shadow-none sm:max-w-[22rem] sm:rounded-none">
        <div className="confirm-card relative rounded-2xl px-8 pb-12 pt-10 text-center">
          <Crest />
          <AlertDialogTitle className="text-balance text-center text-base font-medium leading-7 text-on-media">{message}</AlertDialogTitle>
          {note ? (
            <AlertDialogDescription className="mt-2 text-center text-xs leading-5 text-on-media/70">{note}</AlertDialogDescription>
          ) : (
            <AlertDialogDescription className="sr-only">{confirmLabel}</AlertDialogDescription>
          )}
          <div className="mt-7 flex flex-col gap-5">
            <AlertDialogAction onClick={onConfirm} disabled={confirmDisabled} className="btn-amber h-12 w-full rounded-full text-base font-medium disabled:pointer-events-none disabled:opacity-50">
              {confirmLabel}
            </AlertDialogAction>
            <AlertDialogCancel className="btn-amber mt-0 h-12 w-full rounded-full text-base font-medium">{cancelLabel}</AlertDialogCancel>
          </div>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Crest() {
  return (
    <svg viewBox="0 0 360 60" aria-hidden="true" className="pointer-events-none absolute -top-[30px] left-1/2 h-[60px] w-[calc(100%+28px)] -translate-x-1/2" preserveAspectRatio="none">
      <defs>
        <linearGradient id="cc-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--gold-light)" />
          <stop offset="0.5" stopColor="var(--confirm-amber)" />
          <stop offset="1" stopColor="var(--confirm-amber-deep)" />
        </linearGradient>
        <radialGradient id="cc-gem" cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="var(--confirm-gem-light)" />
          <stop offset="1" stopColor="var(--confirm-gem)" />
        </radialGradient>
      </defs>
      {/* long outer horns sweeping past the card's corners */}
      <path d="M180 34 C120 30 60 30 22 34 C10 32 4 24 0 14 C8 22 20 25 34 24 C80 20 130 22 180 28 Z" fill="url(#cc-gold)" />
      <path d="M180 34 C240 30 300 30 338 34 C350 32 356 24 360 14 C352 22 340 25 326 24 C280 20 230 22 180 28 Z" fill="url(#cc-gold)" />
      {/* inner feathers */}
      <path d="M180 30 C150 30 120 26 96 12 C112 18 126 20 138 19 C130 15 124 10 120 4 C134 13 148 18 160 19 C156 15 153 10 152 5 C160 13 170 18 180 20 Z" fill="url(#cc-gold)" />
      <path d="M180 30 C210 30 240 26 264 12 C248 18 234 20 222 19 C230 15 236 10 240 4 C226 13 212 18 200 19 C204 15 207 10 208 5 C200 13 190 18 180 20 Z" fill="url(#cc-gold)" />
      {/* centre shield with the red gem */}
      <path d="M180 6 L194 16 L190 36 L180 44 L170 36 L166 16 Z" fill="url(#cc-gold)" stroke="var(--confirm-amber-deep)" strokeWidth="1" />
      <path d="M180 14 L188 21 L185 33 L180 37 L175 33 L172 21 Z" fill="url(#cc-gem)" />
      <path d="M180 17 L184 22 L180 27 L176 22 Z" fill="var(--gold-light)" opacity="0.85" />
      <g fill="var(--gold-light)">
        <circle cx="2" cy="12" r="1.6" />
        <circle cx="358" cy="12" r="1.6" />
        <circle cx="118" cy="3" r="1.2" />
        <circle cx="242" cy="3" r="1.2" />
        <circle cx="180" cy="3" r="1.4" />
      </g>
    </svg>
  );
}
