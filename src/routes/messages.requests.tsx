import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";

import { Avatar, GenderBadge, Screen, TopBar } from "@/components/messenger-demo-ui";
import { acceptRequest, nowTime, useChatStore } from "@/lib/messenger-demo-store";

export const Route = createFileRoute("/messages/requests")({
  head: () => ({
    meta: [
      { title: "طلبات المتابعة" },
      { name: "description", content: "طلبات المتابعة الواردة والرد عليها." },
      { property: "og:title", content: "طلبات المتابعة" },
      { property: "og:description", content: "طلبات المتابعة الواردة والرد عليها." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RequestsPage,
});

function RequestsPage() {
  const { requests } = useChatStore();

  return (
    <Screen className="bg-card">
      <TopBar title={`طلبات المتابعة(${requests.length})`} />
      <main className="flex-1 px-4 pt-2">
        {requests.length === 0 && (
          <p className="py-16 text-center text-sm text-muted-foreground">لا توجد طلبات متابعة جديدة</p>
        )}
        <ul>
          {requests.map((person) => (
            <li
              key={person.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 py-4"
            >
              <Avatar person={person} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[17px] font-bold leading-snug text-foreground">
                  {person.flag && <span className="shrink-0">{person.flag}</span>}
                  <span className="truncate">{person.name}</span>
                </p>
                <div className="mt-1.5">
                  <GenderBadge person={person} />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await acceptRequest(person.id, nowTime());
                    toast("تمت المتابعة بنجاح");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "تعذّر قبول الطلب");
                  }
                }}
                aria-label={`متابعة ${person.name}`}
                className="h-10 shrink-0 rounded-full bg-gradient-primary px-6 text-[15.5px] font-bold shadow-soft text-primary-foreground transition-transform active:scale-95"
              >
                متابعة
              </button>
            </li>
          ))}
        </ul>
      </main>
    </Screen>
  );
}
