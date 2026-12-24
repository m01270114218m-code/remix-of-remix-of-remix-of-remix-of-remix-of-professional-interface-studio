import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Gift } from "lucide-react";

import { useGoBack } from "@/hooks/use-back";
import { screenHead } from "@/lib/head";
import { BEGINNER_TASKS, DAILY_TASKS } from "@/lib/task-catalog";

export const Route = createFileRoute("/tasks/rules")({
  head: () => screenHead("قاعدة المهمة", "كيف تكمل المهام، متى تتجدد وأين تجد مكافآتها."),
  component: TaskRules,
});

const rules = [
  { title: "أكمل المهام لحصول على المكافآت", lines: ["أكمل المهام اليومية لحصول على مكافآت الهدايا/العناصر."] },
  { title: "وقت إعادة تعيين المهمة", lines: ["تحديث المهام اليومية الساعة 00:00 UTC+3."] },
  {
    title: "تتبع المكافأة",
    lines: ["مكافآت الهدايا: ستضاف إلى مخزونك عند إتمام المهمة. تجده من «سجل المكافآت ← حقيبة».", "مكافآت العناصر: ستضاف إلى مخزونك عند إتمام المهمة. تجد من «الملف الشخصي ← حقيبة»."],
  },
];

function TaskRules() {
  const goBack = useGoBack();
  return (
    <div className="min-h-dvh bg-stage">
      <main className="task-sky mx-auto min-h-dvh w-full max-w-[480px] pb-10 font-sans text-ink">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/tasks" onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <h1 className="text-[17px] font-bold">قاعدة المهمة</h1>
          <span />
        </header>

        <ol className="mt-4 space-y-5 px-4">
          {rules.map((rule, i) => (
            <li key={rule.title}>
              <h2 className="text-[17px] font-bold">
                {i + 1}. {rule.title}
              </h2>
              {rule.lines.map((line) => (
                <p key={line} className="mt-2 text-sm leading-7 text-ink-soft">
                  {line}
                </p>
              ))}
            </li>
          ))}
          <li>
            <h2 className="text-[17px] font-bold">{rules.length + 1}. قائمة المكافآت</h2>
          </li>
        </ol>

        <table className="mx-3 mt-3 w-[calc(100%-1.5rem)] border-collapse bg-surface text-center text-sm">
          <thead>
            <tr className="bg-page text-ink-soft">
              <th scope="col" className="border border-chip-border px-2 py-3 font-normal">
                المهمة
              </th>
              <th scope="col" className="border border-chip-border px-2 py-3 font-normal">
                المكافأة*كمية
              </th>
              <th scope="col" className="border border-chip-border px-2 py-3 font-normal">
                ينتهي خلال (أيام)
              </th>
            </tr>
          </thead>
          <tbody>
            {[...BEGINNER_TASKS, ...DAILY_TASKS].map((task) => (
              <tr key={task.id}>
                <th scope="row" className="border border-chip-border px-2 py-3 font-normal text-ink-soft">
                  {task.title}
                </th>
                <td className="border border-chip-border px-2 py-3">
                  <span className="flex items-center justify-center gap-1.5 text-xs text-ink-soft">
                    <Gift className="size-5 shrink-0 text-teal" />
                    <span className="min-w-0">
                      {task.reward} <span dir="ltr">*{task.amount}</span>
                    </span>
                  </span>
                </td>
                <td className="border border-chip-border px-2 py-3 text-ink-soft">{task.days}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
