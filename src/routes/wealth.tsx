import { createFileRoute } from "@tanstack/react-router";

import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/wealth")({
  head: () => screenHead("مستوى الثروة", "صفحة مستوى الثروة التجريبية."),
  component: WealthPreview,
});

function WealthPreview() {
  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#2B1106]">
      <iframe
        title="مستوى الثروة - نسخة تجريبية"
        src="https://6512f402.zaffa-level-experience-69.pages.dev/"
        className="absolute inset-0 h-full w-full border-0"
        allow="autoplay"
      />
      <div className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+12px)] left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-300/40 bg-black/65 px-4 py-1.5 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur">
        نسخة تجريبية
      </div>
    </main>
  );
}
