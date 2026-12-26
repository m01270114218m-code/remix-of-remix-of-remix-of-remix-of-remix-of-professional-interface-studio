import { createFileRoute } from "@tanstack/react-router";
import { Bell, ChevronLeft } from "lucide-react";

import { Screen, TopBar } from "@/components/messenger-demo-ui";
import { noticeGroups, useSystemNotices } from "@/lib/system-notices";

export const Route = createFileRoute("/messages/system")({
  head: () => ({
    meta: [
      { title: "معلومات النظام" },
      { name: "description", content: "إشعارات ورسائل النظام." },
      { property: "og:title", content: "معلومات النظام" },
      { property: "og:description", content: "إشعارات ورسائل النظام." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SystemPage,
});

function SystemPage() {
  const { data, isLoading, isError } = useSystemNotices();
  const groups = data ?? [];

  return (
    <Screen>
      <TopBar title="معلومات النظام" />
      <main className="flex-1 px-3 pb-8">
        {isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">جارٍ تحميل معلومات النظام...</p>
        ) : isError ? (
          <p className="py-10 text-center text-sm text-muted-foreground">تعذّر تحميل معلومات النظام. حاول مرة أخرى.</p>
        ) : groups.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">لا توجد معلومات جديدة حاليًا.</p>
        ) : groups.map((group) => (
          <section key={group.label}>
            <p className="py-4 text-center text-[12.5px] tabular-nums text-muted-foreground">
              {group.label}
            </p>
            <div className="space-y-3">
              {group.notices.map((notice) => (
                <div key={notice.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-primary-foreground ring-3 ring-accent">
                    <Bell className="size-5" fill="currentColor" />
                  </span>
                  <article className="me-9 rounded-3xl bg-card px-4 py-3.5 shadow-soft">
                    {notice.title && (
                      <h2 className="mb-1.5 text-[17px] font-bold leading-normal text-foreground">
                        {notice.title}
                      </h2>
                    )}
                    <p className="text-[15px] leading-[1.75] text-muted-foreground">{notice.body}</p>
                    {notice.action && (
                      <button
                        type="button"
                        className="mt-3 flex w-full items-center justify-between border-t border-border pt-3 text-[15.5px] font-semibold text-primary-strong"
                      >
                        {notice.action}
                        <ChevronLeft className="size-4 text-muted-foreground" />
                      </button>
                    )}
                  </article>
                </div>
              ))}
            </div>
          </section>
        ))}
      </main>
    </Screen>
  );
}
