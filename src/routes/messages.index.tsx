import { createFileRoute } from "@tanstack/react-router";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/messages/")({
  head: () => screenHead("الرسائل", "قسم الرسائل"),
  component: EmptyMessagesPage,
});

function EmptyMessagesPage() {
  return <main aria-label="قسم الرسائل" className="min-h-dvh w-full bg-background" />;
}
