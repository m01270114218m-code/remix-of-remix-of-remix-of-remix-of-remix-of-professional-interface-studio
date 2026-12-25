import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import frame from "@/assets/frame-teal.webp";
import balloons from "@/assets/gift-balloons.webp";
import car from "@/assets/gift-car.webp";
import crest from "@/assets/gift-crest.webp";
import crystal from "@/assets/gift-crystal.webp";
import hearts from "@/assets/gift-hearts.webp";
import rose from "@/assets/gift-rose.webp";
import pageRose from "@/assets/page-rose.webp";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuthUser } from "@/hooks/use-auth";
import { dailyCheckIn, fetchDaily, keys } from "@/lib/rooms-data";

type Reward = { image?: string; count: number; name: string };

const days: Reward[][] = [
  [{ image: rose, count: 5, name: "وردة ذهبية" }],
  [{ image: hearts, count: 5, name: "قلوب" }],
  [{ image: frame, count: 1, name: "إطار" }],
  [{ image: crystal, count: 5, name: "بلورة" }],
  [{ image: balloons, count: 10, name: "بالونات" }],
  [{ image: pageRose, count: 1, name: "خلفية الصفحة" }],
  [
    { image: car, count: 1, name: "سيارة الدخول" },
    { image: crest, count: 1, name: "شارة VIP" },
  ],
];

const cta = "btn-gold mx-auto mt-4 grid min-h-11 w-[78%] place-items-center rounded-full px-4 py-1.5 text-center font-title text-lg leading-tight";

export function DailyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const daily = useQuery({ queryKey: keys.daily(userId), queryFn: () => fetchDaily(userId), enabled: !!user });
  // Days already signed in this 7-day run; a finished run starts over.
  const done = (daily.data?.day ?? 0) % 7;
  const checkIn = useMutation({
    mutationFn: dailyCheckIn,
    onSuccess: async (day) => {
      toast(`تم تسجيل الدخول لليوم ${Number((day as { day?: number })?.day ?? day)}`);
      onOpenChange(false);
      await queryClient.invalidateQueries({ queryKey: keys.daily(userId) });
    },
    onError: async () => {
      toast.error("سجّلت دخولك اليوم بالفعل، عُد بعد 24 ساعة");
      await queryClient.invalidateQueries({ queryKey: keys.daily(userId) });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(calc(100vw-1.5rem),25rem)] max-w-none gap-0 border-0 bg-transparent p-0 text-gold-light shadow-none">
        <div className="frame-gold rounded-[1.75rem] p-[3px] shadow-2xl">
          <div className="panel-pattern rounded-[1.6rem] px-3 pb-5 pt-5">
            <DialogTitle className="text-gold-shine px-8 text-center font-title text-2xl font-normal leading-snug tracking-normal">
              تسجيل الدخول لتحصل على الهدايا!
            </DialogTitle>
            <DialogDescription className="mt-1 text-center text-[13px] text-on-media/80">هدية جديدة كل يوم لمدة ٧ أيام</DialogDescription>

            <ol className="mt-3 grid grid-cols-4 gap-2">
              {days.map((rewards, i) => (
                <li key={i} className={`frame-gold rounded-xl p-[2px] ${rewards.length > 1 ? "col-span-2" : ""}`}>
                  <div className={`flex h-full flex-col rounded-[10px] bg-teal-deep px-1 pb-1.5 pt-1 ${i < done ? "opacity-50" : ""}`}>
                    <span className="text-[11px] leading-none text-gold-light">
                      يوم{i + 1}
                      {i < done ? " ✓" : ""}
                    </span>
                    <div className="flex flex-1 items-center justify-around">
                      {rewards.map((r, j) => (
                        <div key={r.name} className="flex items-center gap-2">
                          {j > 0 ? <span className="text-lg font-bold text-gold">+</span> : null}
                          <div className="flex flex-col items-center">
                            {r.image ? (
                              <img src={r.image} alt={r.name} loading="lazy" className="size-14 object-contain drop-shadow" />
                            ) : (
                              <span role="img" aria-label={r.name} className="my-1.5 block h-11 w-12 rounded-md bg-linear-to-b from-tile-pink to-like ring-1 ring-gold" />
                            )}
                            <span className="text-xs leading-none text-on-media" dir="ltr">
                              ×{r.count}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            {user ? (
              <button type="button" disabled={checkIn.isPending} onClick={() => checkIn.mutate()} className={cta}>
                سجل دخولك واحصل على الجائزة
              </button>
            ) : (
              <Link to="/auth" className={cta}>
                سجل دخولك واحصل على الجائزة
              </Link>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
