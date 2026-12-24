import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { SettingsScreen, SignInGate } from "@/components/rooms/settings-screen";
import { Switch } from "@/components/ui/switch";
import { screenHead } from "@/lib/head";
import { DEFAULT_NOTIFY, fetchSettings, keys, saveSettings, type NotifySettings } from "@/lib/rooms-data";

export const Route = createFileRoute("/settings/notifications")({
  head: () => screenHead("اشعار الرسالة", "اختر الإشعارات التي تريد استلامها."),
  component: () => (
    <SettingsScreen title="اشعار الرسالة">
      <SignInGate>{(userId) => <Toggles userId={userId} />}</SignInGate>
    </SettingsScreen>
  ),
});

const options: { key: keyof NotifySettings; label: string; hint: string }[] = [
  { key: "notify_messages", label: "الرسائل الخاصة", hint: "عند وصول رسالة جديدة" },
  { key: "notify_likes", label: "الإعجابات", hint: "عند الإعجاب بإحدى لحظاتك" },
  { key: "notify_follows", label: "المتابعون", hint: "عند متابعة غرفتك" },
];

function Toggles({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const key = keys.settings(userId);
  const settings = useQuery({ queryKey: key, queryFn: () => fetchSettings(userId) });
  const save = useMutation({
    mutationFn: (next: NotifySettings) => saveSettings(userId, next),
    onMutate: (next) => {
      const previous = queryClient.getQueryData<NotifySettings>(key);
      queryClient.setQueryData(key, next);
      return { previous };
    },
    onError: (_error, _next, context) => {
      queryClient.setQueryData(key, context?.previous);
      toast.error("تعذّر حفظ الإعداد، حاول مرة أخرى");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  if (settings.isPending) return <p className="py-10 text-center text-sm text-ink-soft">جارٍ التحميل…</p>;
  if (settings.isError)
    return (
      <p role="alert" className="py-10 text-center text-sm text-destructive">
        تعذّر تحميل الإعدادات، أعد المحاولة لاحقًا.
      </p>
    );
  const value = settings.data ?? DEFAULT_NOTIFY;

  return (
    <ul className="divide-y divide-page bg-surface">
      {options.map((o) => (
        <li key={o.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <label htmlFor={o.key} className="min-w-0">
            <span className="block text-[15px]">{o.label}</span>
            <span className="block text-[13px] text-ink-soft">{o.hint}</span>
          </label>
          <span dir="ltr" className="grid">
            <Switch
              id={o.key}
              checked={value[o.key]}
              onCheckedChange={(checked) => save.mutate({ ...value, [o.key]: checked })}
              className="h-6 w-11 data-[state=checked]:bg-teal data-[state=unchecked]:bg-chip-border [&>span]:size-5 [&>span]:data-[state=checked]:translate-x-5"
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
