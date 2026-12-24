import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import logo from "@/assets/nav-room.webp";
import { SettingsScreen } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/settings/about")({
  head: () => screenHead("حول غرف الصوت", "تعرّف على تطبيق غرف الصوت وإصداره."),
  component: About,
});

const rowClass = "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-[15px]";

function About() {
  return (
    <SettingsScreen title="حول غرف الصوت">
      <div className="flex flex-col items-center px-6 pb-7 pt-3 text-center">
        <span className="frame-gold rounded-3xl p-[3px] shadow-[var(--shadow-card)]">
          <span className="panel-pattern grid size-24 place-items-center rounded-[1.3rem]">
            <img src={logo} alt="" className="h-16 w-auto object-contain drop-shadow" />
          </span>
        </span>
        <p className="mt-3 font-title text-2xl text-teal-deep">غرف الصوت</p>
        <p className="text-[13px] text-ink-soft" dir="ltr">
          v1.0.0
        </p>
        <p className="mt-3 text-[15px] leading-7 text-ink-soft">مكان للونس والكلام مع ناس جديدة في غرف صوتية مشتركة، ومشاركة لحظاتك مع الجميع.</p>
      </div>
      <ul className="divide-y divide-page bg-surface">
        <li>
          <Link to="/settings/privacy" className={rowClass}>
            بيان الخصوصية
            <ChevronLeft className="size-5 text-ink-soft/50" />
          </Link>
        </li>
        <li>
          <Link to="/settings/feedback" className={rowClass}>
            الاقتراحات
            <ChevronLeft className="size-5 text-ink-soft/50" />
          </Link>
        </li>
      </ul>
    </SettingsScreen>
  );
}
