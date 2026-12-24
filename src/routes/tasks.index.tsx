import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, CircleHelp } from "lucide-react";
import { toast } from "sonner";

import { icon3d } from "@/components/rooms/icons3d";
import { useAuthUser } from "@/hooks/use-auth";
import { useGoBack } from "@/hooks/use-back";
import { screenHead } from "@/lib/head";
import { dailyAvailable, fetchDaily, fetchUserFollowingCount, keys } from "@/lib/rooms-data";
import { BEGINNER_TASKS, DAILY_TASKS, taskDone, type Task, type TaskId } from "@/lib/task-catalog";

export const Route = createFileRoute("/tasks/")({
  head: () => screenHead("مهمة", "مهام المبتدئ والمهام اليومية ومكافآتها."),
  component: Tasks,
});

const taskIcon: Record<TaskId, string> = {
  mic3: icon3d.official,
  gift1: icon3d.rewards,
  follow3: icon3d.fans,
  checkin: icon3d.tasks,
  room10: icon3d.host,
  mic10: icon3d.feedback,
  spend100: icon3d.store,
  recharge1: icon3d.coin,
  recharge3000: icon3d.wealth,
};

const goClass = "btn-teal grid h-9 w-24 shrink-0 place-items-center rounded-full text-[15px] font-bold text-gold-light shadow";

function Go({ task }: { task: Task }) {
  const label = "لاكمال";
  if (task.go === "me")
    return (
      <Link to="/" search={{ tab: "me" }} className={goClass}>
        {label}
      </Link>
    );
  if (task.go === "moments")
    return (
      <Link to="/" search={{ tab: "moments" }} className={goClass}>
        {label}
      </Link>
    );
  if (task.go === "store")
    return (
      <Link to="/store" search={{}} className={goClass}>
        {label}
      </Link>
    );
  if (task.go === "wallet")
    return (
      <Link to="/wallet" search={{}} className={goClass}>
        {label}
      </Link>
    );
  return (
    <button type="button" onClick={() => toast("الغرف الصوتية ستتوفر قريبًا")} className={goClass}>
      {label}
    </button>
  );
}

function TaskList({ title, tasks, isDone }: { title: string; tasks: Task[]; isDone: (task: Task) => boolean }) {
  return (
    <section className="rounded-2xl bg-surface px-3.5 pb-2 pt-4 shadow-sm">
      <h2 className="text-[17px] font-bold">{title}</h2>
      <ul className="mt-2">
        {tasks.map((task) => {
          return (
            <li key={task.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5">
              <img src={taskIcon[task.id]} alt="" className="size-14 object-contain drop-shadow" />
              <span className="min-w-0">
                <span className="block text-[15px] leading-6">{task.title}</span>
                <span className="block truncate text-xs text-teal">
                  {task.reward} <span dir="ltr">x{task.amount}</span>
                </span>
              </span>
              {isDone(task) ? <span className="grid h-9 w-24 shrink-0 place-items-center rounded-full bg-chip text-[15px] text-ink-soft">تم</span> : <Go task={task} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Tasks() {
  const goBack = useGoBack();
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const following = useQuery({ queryKey: keys.userFollowing(userId), queryFn: () => fetchUserFollowingCount(userId), enabled: !!user });
  const daily = useQuery({ queryKey: keys.daily(userId), queryFn: () => fetchDaily(userId), enabled: !!user });
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const state = {
    following: following.data ?? 0,
    checkedInToday: !!user && daily.isSuccess && now !== null && !dailyAvailable(daily.data?.last_at ?? null, now),
  };
  const isDone = (task: Task) => taskDone(task.id, state);

  return (
    <div className="min-h-dvh bg-stage">
      <main className="task-sky mx-auto min-h-dvh w-full max-w-[480px] pb-10 font-sans text-ink">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center px-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <Link to="/" search={{ tab: "me" }} onClick={goBack} aria-label="رجوع" className="grid size-9 place-items-center justify-self-start">
            <ChevronRight className="size-7" strokeWidth={2.6} />
          </Link>
          <h1 className="text-[17px] font-bold">مهمة</h1>
          <Link to="/tasks/rules" aria-label="قاعدة المهمة" className="grid size-9 place-items-center justify-self-end">
            <CircleHelp className="size-6" />
          </Link>
        </header>
        <div className="mt-4 space-y-3 px-3">
          <TaskList title="مهمة مبتدئ" tasks={BEGINNER_TASKS} isDone={isDone} />
          <TaskList title="المهمة اليومية" tasks={DAILY_TASKS} isDone={isDone} />
        </div>
      </main>
    </div>
  );
}
