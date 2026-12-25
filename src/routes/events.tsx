import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListFilter } from "lucide-react";

import bg from "@/assets/bg.webp";
import center from "@/assets/ev-center.webp";
import magic from "@/assets/ev-magic.webp";
import mask from "@/assets/mask.webp";
import { Flag, type Country } from "@/components/rooms/bits";
import { BottomNav } from "@/components/rooms/bottom-nav";
import { screenHead } from "@/lib/head";
import { fetchCharismaRanking, fetchEvents, keys } from "@/lib/rooms-data";

export const Route = createFileRoute("/events")({
  head: () => screenHead("فعالية", "اكتشف قائمة السحر ومركز النشاطات والفعاليات الرائجة."),
  component: Events,
});

const countries: { id: Country; name: string }[] = [
  { id: "dz", name: "الجزائر" },
  { id: "ae", name: "الإمارات" },
  { id: "jo", name: "الأردن" },
  { id: "eg", name: "مصر" },
];

// Accounts do not carry a country yet.
const countryFlags: Record<Country, string> = { eg: "🇪🇬", dz: "🇩🇿", ae: "🇦🇪", jo: "🇯🇴" };

// Centres of the three empty medallions in the banner art, as left offsets.
const medallions = ["left-[23.9%]", "left-[10.3%]", "left-[37.5%]"];

function Events() {
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);
  const ranking = useQuery({ queryKey: [...keys.charismaRanking, selectedCountry], queryFn: () => fetchCharismaRanking(selectedCountry ? countryFlags[selectedCountry] : undefined) });
  const events = useQuery({ queryKey: keys.events, queryFn: fetchEvents });
  const top = (ranking.data ?? []).slice(0, 3);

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

          <Link to="/rank" search={{}} className="relative mt-3 block overflow-hidden rounded-2xl shadow-md" aria-label="قائمة السحر">
            <img src={magic} alt="" className="aspect-[1024/378] w-full object-cover" />
            {medallions.map((left, i) => (
              <img
                key={left}
                src={top[i]?.avatar ?? mask}
                alt=""
                referrerPolicy="no-referrer"
                className={`absolute top-[50%] aspect-square w-[8.6%] -translate-x-1/2 -translate-y-1/2 rounded-full object-cover ${left}`}
              />
            ))}
            <span className="absolute right-[27%] top-1/2 -translate-y-1/2 text-xl font-bold text-on-media text-outline-dark">قائمة السحر</span>
          </Link>

          <h2 className="mt-4 text-[17px] font-bold">مركز النشاطات</h2>
          <Link to="/tasks" className="relative mt-2 block overflow-hidden rounded-2xl shadow-md">
            <img src={center} alt="" className="aspect-[1024/378] w-full object-cover" />
            <span className="absolute inset-y-0 left-[30%] right-[30%] flex flex-col items-center justify-center gap-1.5">
              <span className="whitespace-nowrap text-2xl font-bold text-gold-light text-outline-dark">مركز البنرات</span>
              <span className="btn-gold rounded-full px-5 py-1 text-sm">انضم الآن</span>
            </span>
          </Link>

          <h2 className="mt-4 text-[17px] font-bold">فعالية رائجة</h2>
          {events.isPending ? (
            <p className="py-6 text-center text-sm text-ink-soft">جارٍ التحميل…</p>
          ) : events.isError ? (
            <p role="alert" className="py-6 text-center text-sm text-destructive">
              تعذّر تحميل الفعاليات.
            </p>
          ) : events.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-soft">لا توجد فعاليات حاليًا</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {events.data.map((e) => (
                <li key={e.id} className="overflow-hidden rounded-2xl bg-surface shadow-md">
                  <div className="relative">
                    <img src={e.art} alt="" loading="lazy" className="aspect-[1024/378] w-full object-cover" />
                    <p className="absolute inset-y-0 right-3 flex w-1/2 items-center justify-center text-center text-2xl font-bold leading-9 text-on-media text-outline-dark">{e.title}</p>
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
