import { createFileRoute } from "@tanstack/react-router";
import { ControlPanel } from "@/components/app/ControlPanel";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة التحكم | الوحدة العربية" },
      { name: "description", content: "إدارة المستخدمين والأصول والهدايا والوكالات والألعاب وإعدادات التطبيق." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ControlPanel,
});
