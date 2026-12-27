import { Ban, ChevronLeft, MoreHorizontal, ShieldCheck, UserRound } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Avatar, Presence } from "@/components/messenger-demo-ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { blockUser, unblockUser, type Person } from "@/lib/messenger-demo-store";
import { cn } from "@/lib/utils";

const rowClass =
  "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start text-[16px] font-semibold transition-colors active:bg-muted";

function RowIcon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary-strong",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ChatMenu({ person, blocked }: { person: Person; blocked: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          aria-label="خيارات"
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-muted"
        >
          <MoreHorizontal className="size-6" />
        </SheetTrigger>
        <SheetContent
          side="bottom"
          className="mx-auto max-w-[430px] gap-0 rounded-t-3xl border-0 bg-card px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 [&>button]:hidden"
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
          <div className="mb-4 flex items-center gap-3">
            <Avatar person={person} showOnline />
            <div className="min-w-0">
              <SheetTitle className="truncate text-[17px] font-bold leading-snug">
                {person.name}
              </SheetTitle>
              <SheetDescription asChild>
                <div className="mt-1">
                  <Presence person={person} className="text-[13.5px]" />
                </div>
              </SheetDescription>
            </div>
          </div>

          <div>
            {/* The owner's app opens its own profile screen from here. */}
            <Link to="/profile/$userId" params={{ userId: person.id }} className={rowClass} onClick={() => setOpen(false)}>
              <RowIcon>
                <UserRound className="size-5" />
              </RowIcon>
              <span className="flex-1">عرض الملف الشخصي</span>
              <ChevronLeft className="size-4 text-muted-foreground" />
            </Link>
            {blocked ? (
              <button
                type="button"
                className={rowClass}
                onClick={async () => {
                  try {
                    await unblockUser(person.id);
                    setOpen(false);
                    toast("تم إلغاء حظر المستخدم");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "تعذّر إلغاء الحظر");
                  }
                }}
              >
                <RowIcon>
                  <ShieldCheck className="size-5" />
                </RowIcon>
                إلغاء حظر المستخدم
              </button>
            ) : (
              <button
                type="button"
                className={cn(rowClass, "text-destructive")}
                onClick={() => {
                  setOpen(false);
                  setConfirming(true);
                }}
              >
                <RowIcon className="bg-destructive/10 text-destructive">
                  <Ban className="size-5" />
                </RowIcon>
                حظر المستخدم
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-[380px] rounded-[28px] border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl" dir="rtl">
          <AlertDialogHeader className="text-right">
            <AlertDialogTitle className="text-lg font-black text-slate-900">تأكيد حظر المستخدم</AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-6 text-slate-600">
              لن تتمكن من مراسلته حتى تلغي الحظر. يمكنك إلغاء الحظر في أي وقت.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 sm:space-x-0">
            <AlertDialogCancel className="mt-0 h-11 flex-1 rounded-full border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200">إلغاء</AlertDialogCancel>
            <AlertDialogAction
              className="h-11 flex-1 rounded-full bg-rose-600 text-white hover:bg-rose-700"
              onClick={async () => {
                try {
                  await blockUser(person.id);
                  toast("تم حظر المستخدم");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "تعذّر حظر المستخدم");
                }
              }}
            >
              حظر
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
