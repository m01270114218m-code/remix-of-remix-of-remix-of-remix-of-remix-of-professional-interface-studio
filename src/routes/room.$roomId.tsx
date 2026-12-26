import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { usePersistentRoom } from "@/components/room/persistent-room";

export const Route = createFileRoute("/room/$roomId")({ component: VoiceRoomRoute });

function VoiceRoomRoute() {
  const { roomId } = Route.useParams();
  const { activeRoomId, setActiveRoomId, setMinimized } = usePersistentRoom();

  useEffect(() => {
    setActiveRoomId(roomId);
    setMinimized(false);
  }, [roomId, setActiveRoomId, setMinimized]);

  // The persistent host above the route outlet owns the live Room instance.
  // Keeping it there prevents navigation from disconnecting the voice session.
  return <div className="min-h-dvh bg-stage" aria-label={activeRoomId === roomId ? "جارٍ عرض الغرفة" : "جارٍ فتح الغرفة"} />;
}
