import { createFileRoute } from "@tanstack/react-router";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/messages/$userId")({
  head: () => screenHead("محادثة", "قسم الرسائل"),
  component: EmptyChatPage,
});

function EmptyChatPage() {
  return <main aria-label="قسم الرسائل" className="min-h-dvh w-full bg-background" />;
}
