import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { SettingsScreen } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/settings/language")({
  head: () => screenHead("اعداد اللغة", "لغة واجهة التطبيق."),
  component: Language,
});

function Language() {
  return (
    <SettingsScreen title="اعداد اللغة">
      <ul className="divide-y divide-page bg-surface" aria-label="اللغات">
        <li aria-current="true" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-[15px] font-bold">
          العربية
          <Check className="size-5 text-teal" strokeWidth={3} />
        </li>
        <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-[15px] text-ink-soft">
          English
          <span className="rounded-full bg-chip px-2.5 py-0.5 text-xs">قريبًا</span>
        </li>
      </ul>
      <p className="px-4 pt-3 text-[13px] text-ink-soft">التطبيق متاح حاليًا باللغة العربية فقط.</p>
    </SettingsScreen>
  );
}
