import { createFileRoute } from "@tanstack/react-router";

/**
 * Keep the reference sign-in project running as its own application.
 * The iframe creates a hard CSS/DOM boundary: app styles, fonts, buttons,
 * cards and global resets cannot alter the reference UI.
 * Start on the exact reference welcome page; its own buttons navigate to the reference login screens.
 */
export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    ],
  }),
  component: ReferenceSignIn,
});

function ReferenceSignIn() {
  return (
    <iframe
      title="صفحة تسجيل الدخول"
      src="https://4134294e.google-id-sign-in.pages.dev/"
      className="fixed inset-0 z-[10000] block h-[100dvh] w-screen border-0 bg-transparent"
      allow="camera; microphone; clipboard-read; clipboard-write"
      allowFullScreen
    />
  );
}
