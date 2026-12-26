import { HallPanel } from "@/components/rooms/hall-screen";
import type { PublishedAgencyEvent, PublishedRechargeBanner } from "@/lib/rooms-data";

function eventDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "Africa/Cairo" }).format(new Date(value));
}

export function AgencyPublishedContent({
  events,
  eventsLoading,
  banners,
  bannersLoading,
}: {
  events: PublishedAgencyEvent[];
  eventsLoading: boolean;
  banners?: PublishedRechargeBanner[];
  bannersLoading?: boolean;
}) {
  return (
    <>
      {banners !== undefined ? (
        <HallPanel title="بنرات الوكالة المنشورة">
          {bannersLoading ? (
            <p className="py-3 text-center text-sm text-on-media/75">جارٍ تحميل البنرات…</p>
          ) : banners.length ? (
            <div className="space-y-2.5">
              {banners.map((banner) => {
                const art = <img src={banner.art} alt="بنر الوكالة" loading="lazy" className="block aspect-[16/5] w-full rounded-xl object-cover" />;
                return banner.clickUrl ? (
                  <a key={banner.id} href={banner.clickUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl">
                    {art}
                  </a>
                ) : (
                  <div key={banner.id} className="overflow-hidden rounded-xl">{art}</div>
                );
              })}
            </div>
          ) : (
            <p className="py-3 text-center text-sm text-on-media/75">لا توجد بنرات منشورة حالياً.</p>
          )}
        </HallPanel>
      ) : null}

      <HallPanel title="الفعاليات المنشورة من لوحة التحكم">
        {eventsLoading ? (
          <p className="py-3 text-center text-sm text-on-media/75">جارٍ تحميل الفعاليات…</p>
        ) : events.length ? (
          <ul className="space-y-3">
            {events.map((event) => (
              <li key={event.id} className="overflow-hidden rounded-xl bg-hall-box">
                {event.art ? <img src={event.art} alt="" loading="lazy" className="block aspect-[16/6] w-full object-cover" /> : null}
                <div className="p-3">
                  <p className="font-bold text-gold">{event.title}</p>
                  {event.description ? <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-on-media/85">{event.description}</p> : null}
                  <p className="mt-2 text-xs text-on-media/65">
                    {eventDate(event.startsAt)}
                    {event.endsAt ? ` — ${eventDate(event.endsAt)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-3 text-center text-sm text-on-media/75">لا توجد فعاليات منشورة حالياً.</p>
        )}
      </HallPanel>
    </>
  );
}
