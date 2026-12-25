import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/vip")({
  head: () => ({ meta: [{ title: "قسم تحت التطوير" }] }),
  component: VipPage,
});

function VipPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-stage px-6 text-center text-ink">
      <section className="w-full max-w-sm rounded-3xl border border-border bg-surface p-6 shadow-xl">
        <h1 className="text-xl font-black">قسم تحت التطوير</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">هذا القسم متوقف مؤقتًا، وجميع خدماته وعمليات الشراء معطلة حتى اكتمال التطوير.</p>
        <Link to="/" search={{ tab: "me" }} className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground">العودة للتطبيق</Link>
      </section>
    </main>
  );
}
