import { Check, MessageSquareWarning, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const REASONS = [
  "مشكلة في تسجيل الدخول",
  "نسيت المعرّف أو كلمة المرور",
  "حسابي موقوف أو محظور",
  "مشكلة أخرى",
];
const MAX_DETAILS_LENGTH = 200;

/** Report mark for the top-left corner of a sign-in screen; opens a short report form (design preview). */
export function ReportButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason) return;
    setOpen(false);
    setReason(null);
    setDetails("");
    toast.success("تم استلام بلاغك، شكراً لك");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="بلاغ"
          className={cn(
            "animate-rise bg-royal-gradient relative flex size-8 cursor-pointer items-center justify-center rounded-full text-foreground transition-all duration-300 focus-visible:ring-3 focus-visible:ring-royal-light/40 focus-visible:outline-hidden active:scale-95",
            className,
          )}
        >
          <span
            aria-hidden="true"
            className="animate-halo absolute inset-0 rounded-full bg-royal-light/60 blur-sm"
          />
          <MessageSquareWarning aria-hidden="true" className="relative size-4" />
        </button>
      </DialogTrigger>
      <DialogContent
        dir="rtl"
        className="w-[calc(100%-2.5rem)] max-w-sm gap-0 rounded-3xl border-royal-light/30 bg-card p-5 sm:rounded-3xl"
      >
        <DialogHeader className="space-y-1 text-center sm:text-center">
          <DialogTitle className="text-xl font-extrabold">إرسال بلاغ</DialogTitle>
          <DialogDescription>اختر نوع المشكلة وسنراجعها في أقرب وقت</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <div role="radiogroup" aria-label="نوع المشكلة" className="space-y-2">
            {REASONS.map((label) => {
              const selected = reason === label;
              return (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setReason(label)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-right text-sm font-bold transition-all duration-300 focus-visible:ring-3 focus-visible:ring-royal-light/40 focus-visible:outline-hidden active:scale-[0.98]",
                    selected
                      ? "bg-royal-gradient shadow-royal border-royal-light/60"
                      : "border-royal-light/20 bg-background/60 text-muted-foreground",
                  )}
                >
                  {label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full border transition-all",
                      selected
                        ? "border-foreground bg-foreground text-accent"
                        : "border-royal-light/40",
                    )}
                  >
                    {selected && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          <Textarea
            aria-label="تفاصيل البلاغ"
            placeholder="اكتب التفاصيل (اختياري)"
            maxLength={MAX_DETAILS_LENGTH}
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="min-h-0 resize-none rounded-2xl border-royal-light/25 bg-background/60 px-4 py-2.5 text-sm focus-visible:border-royal-light focus-visible:ring-3 focus-visible:ring-royal-light/25 md:text-sm"
          />
          <Button type="submit" variant="royal" size="auth" className="h-12" disabled={!reason}>
            <Send aria-hidden="true" className="size-4 -scale-x-100" />
            إرسال البلاغ
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
