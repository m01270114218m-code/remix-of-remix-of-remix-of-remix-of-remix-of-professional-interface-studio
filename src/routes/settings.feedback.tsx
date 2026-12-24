import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { SettingsScreen, SignInGate } from "@/components/rooms/settings-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { MAX_SUGGESTION, SUGGESTION_KINDS, canSendSuggestion, fetchSuggestions, keys, sendSuggestion, timeAgo, type SuggestionKind } from "@/lib/rooms-data";

export const Route = createFileRoute("/settings/feedback")({
  head: () => screenHead("الاقتراحات", "أرسل اقتراحك أو مشكلتك لفريق غرف الصوت."),
  component: FeedbackPage,
});

const FORM_ID = "feedback-form";

function FeedbackPage() {
  const { user } = useAuthUser();
  const userId = user?.id ?? "";
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<SuggestionKind | null>(null);
  const [text, setText] = useState("");
  const key = keys.suggestions(userId);

  const send = useMutation({
    mutationFn: (chosen: SuggestionKind) => sendSuggestion(userId, chosen, text),
    onSuccess: async () => {
      setText("");
      setKind(null);
      toast("تم الإرسال، شكرًا لك");
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: () => toast.error("تعذّر الإرسال، حاول مرة أخرى"),
  });

  const ready = !!user && canSendSuggestion(kind, text) && !send.isPending;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && kind) send.mutate(kind);
  };

  return (
    <SettingsScreen
      title="الاقتراحات"
      action={
        <button
          type="submit"
          form={FORM_ID}
          disabled={!ready}
          className="h-8 rounded-full bg-teal px-4 text-sm text-on-media disabled:bg-chip disabled:text-ink-soft/60"
        >
          ارسال
        </button>
      }
    >
      <SignInGate>
        {(id) => (
          <>
            <form id={FORM_ID} onSubmit={submit} className="px-3.5">
              <fieldset>
                <legend className="text-[15px] font-bold">اختر نوع مشكلة</legend>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-5">
                  {SUGGESTION_KINDS.map((k) => (
                    <label key={k} className="flex items-center gap-2 text-[15px]">
                      <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" />
                      <span
                        className="grid size-5 place-items-center rounded-full border-2 border-chip-border bg-surface after:size-2.5 after:rounded-full peer-checked:border-teal peer-checked:after:bg-teal peer-focus-visible:ring-2 peer-focus-visible:ring-teal/40"
                        aria-hidden="true"
                      />
                      {k}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-7 rounded-xl bg-chip/50 px-4 pb-3 pt-3.5">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={MAX_SUGGESTION}
                  rows={5}
                  aria-label="وصف المشكلة أو الاقتراح"
                  placeholder="يرجى وصف المشكلات أو الاقتراحات التي واجهتك أثناء استخدام التطبيق. بعد تقديم الملاحظات، سنرد عليك في أقرب وقت ممكن."
                  className="block w-full resize-none bg-transparent text-[15px] leading-7 outline-hidden placeholder:text-ink-soft/60"
                />
                <p className="text-end text-xs text-ink-soft/70" dir="ltr">
                  {text.length}/{MAX_SUGGESTION}
                </p>
              </div>
            </form>
            <Sent userId={id} />
          </>
        )}
      </SignInGate>
    </SettingsScreen>
  );
}

function Sent({ userId }: { userId: string }) {
  const sent = useQuery({ queryKey: keys.suggestions(userId), queryFn: () => fetchSuggestions(userId) });
  const now = Date.now();
  if (!sent.data || sent.data.length === 0) return null;

  return (
    <section aria-label="رسائلي السابقة">
      <h2 className="px-4 pb-1.5 pt-6 text-[13px] text-ink-soft">رسائلي السابقة</h2>
      <ul className="divide-y divide-page bg-surface">
        {sent.data.map((s) => (
          <li key={s.id} className="px-4 py-3">
            <p className="whitespace-pre-wrap break-words text-[15px] leading-6">{s.body}</p>
            <p className="mt-1 text-xs text-ink-soft">{timeAgo(s.created_at, now)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
