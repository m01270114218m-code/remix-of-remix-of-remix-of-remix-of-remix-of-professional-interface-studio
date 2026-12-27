import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ListFilter } from "lucide-react";

import bg from "@/assets/bg.webp";
import { Flag, type Country } from "@/components/rooms/bits";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { screenHead } from "@/lib/head";
import { supabase } from "@/integrations/supabase/client";
import { fetchEvents, keys } from "@/lib/rooms-data";

export const Route = createFileRoute("/events")({
  head: () => screenHead("فعالية", "اكتشف الفعاليات المنشورة من لوحة التحكم."),
  component: Events,
});

const countries: { id: Country; name: string }[] = [
  { id: "dz", name: "الجزائر" },
  { id: "ae", name: "الإمارات" },
  { id: "jo", name: "الأردن" },
  { id: "eg", name: "مصر" },
];

function Events() {
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const queryClient = useQueryClient();
  const events = useQuery({ queryKey: keys.events, queryFn: fetchEvents });
  const visibleEvents = (events.data ?? []).filter((event) => !selectedCountry || !event.country || event.country === selectedCountry);
  useEffect(() => {
    const channel = supabase.channel("published-events-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_catalog" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.events });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "app_assets" }, () => {
        void queryClient.invalidateQueries({ queryKey: keys.events });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="relative mx-auto min-h-dvh w-full max-w-[480px] overflow-x-clip bg-mint pb-[calc(env(safe-area-inset-bottom)+7.5rem)] font-sans text-ink">
        <div className="absolute inset-x-0 top-0 h-52 overflow-hidden">
          <img src={bg} alt="" fetchPriority="high" className="w-full object-cover object-top" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-mint to-transparent" />
        </div>

        <div className="relative px-3">
          <header className="pt-[calc(env(safe-area-inset-top)+2.75rem)]">
            <h1 className="inline-block font-display text-[26px] font-bold text-on-media text-outline-dark">اكتشف</h1>
          </header>

          <section className="mt-3" aria-labelledby="local">
            <h2 id="local" className="text-[17px] font-bold">
              التصنيف المحلي {selectedCountry ? "· " + countries.find(c => c.id === selectedCountry)?.name : ""}
            </h2>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <ul className="no-scrollbar flex gap-2 overflow-x-auto">
                {countries.map((c) => (
                  <li key={c.id} className="shrink-0">
                    <button type="button" onClick={() => setSelectedCountry(current => current === c.id ? null : c.id)} aria-pressed={selectedCountry === c.id} className={`flex h-10 items-center gap-2 rounded-full px-3.5 text-sm ring-1 ring-gold/40 ${selectedCountry === c.id ? "bg-gold text-gold-brown" : "bg-surface/80 text-gold-brown"}`}>
                      <Flag country={c.id} />
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setSelectedCountry(null)} aria-label="مسح تصفية الدول" className="btn-gold grid size-10 place-items-center rounded-full">
                <ListFilter className="size-5" />
              </button>
            </div>
          </section>



          <h2 className="mt-4 text-[17px] font-bold">فعالية رائجة</h2>
          {events.isPending ? (
            <p className="py-6 text-center text-sm text-ink-soft">جارٍ التحميل…</p>
          ) : events.isError ? (
            <p role="alert" className="py-6 text-center text-sm text-destructive">
              تعذّر تحميل الفعاليات.
            </p>
          ) : visibleEvents.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-soft">لا توجد فعاليات حاليًا</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {visibleEvents.map((e) => (
                <li key={e.id} className="overflow-hidden rounded-2xl bg-surface shadow-md">
                  <div className="relative overflow-hidden" style={{ isolation: "isolate" }}>
                    <img src={e.art} alt={e.title || "فعالية"} loading="lazy" className="block aspect-[1024/378] w-full object-cover" />
                    <div aria-hidden="true" style={{ position: "absolute", inset: "35% 0 0", zIndex: 5, background: "linear-gradient(to top, rgba(0,0,0,.92), rgba(0,0,0,.32), transparent)", pointerEvents: "none" }} />
                    <div style={{ position: "absolute", zIndex: 20, right: 12, bottom: 12, left: 12, display: "flex", justifyContent: "flex-start", pointerEvents: "none" }}>
                      <h3 dir="auto" style={{ display: "inline-block", maxWidth: "100%", margin: 0, padding: "8px 14px", border: "1px solid rgba(255,255,255,.55)", borderRadius: 12, background: "rgba(0,0,0,.88)", color: "#fff", fontSize: 20, fontWeight: 900, lineHeight: 1.5, textAlign: "right", textShadow: "0 2px 5px #000", boxShadow: "0 3px 14px rgba(0,0,0,.7)", opacity: 1, visibility: "visible" }}>
                        {e.title?.trim() || "فعالية جديدة"}
                      </h3>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm text-ink-soft">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-bold text-ink">{e.title}</h3>
                      {e.description ? <p className="mt-1 text-xs leading-5">{e.description}</p> : null}
                    </div>
                    {e.link ? <a href={e.link} target="_blank" rel="noreferrer" className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">التفاصيل</a> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <BottomNav active="فعالية" />
      </main>
    </div>
  );
}
