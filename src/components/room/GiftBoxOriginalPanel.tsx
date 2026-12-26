import { useMemo, useState } from "react";
import { GiftBox, type GiftBoxRecipient } from "@/components/gift-box-original";
import type { DemoGift } from "@/components/gift-box-original-data";
import type { Gift } from "./data";
import "./gift-box-original.css";

type RoomRecipient = { id: string; seat: number; name: string; img: string };

function stableCategory(id: string): "luck" | "famous" {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return hash % 2 === 0 ? "luck" : "famous";
}

export function GiftBoxOriginalPanel({
  onClose,
  balance,
  gifts,
  recipients,
  onSendGift,
}: {
  onClose: () => void;
  balance: number;
  gifts: Gift[];
  recipients: RoomRecipient[];
  onSendGift: (gift: Gift, quantity: number, seats: number[]) => Promise<boolean>;
}) {
  const [category, setCategory] = useState("all");
  const [sending, setSending] = useState(false);
  // Keep the actual Supabase user id as recipient identity; the seat number is only the room display position.
  const recipientItems = useMemo<GiftBoxRecipient[]>(
    () => recipients.map((recipient) => ({ id: recipient.id, seat: recipient.seat, name: recipient.name, avatar: recipient.img })),
    [recipients],
  );
  const giftItems = useMemo<DemoGift[]>(
    () => gifts.filter((gift) => !!gift.catalogId && !!gift.imageUrl).map((gift) => {
      const meta = (gift.catalogType || "").toLowerCase();
      const isLuck = meta.includes("luck") || meta.includes("حظ") || meta.includes("lucky");
      const isFamous = meta.includes("famous") || meta.includes("مشاهير") || meta.includes("vip");
      return {
        id: gift.catalogId as string,
        name: gift.name,
        image: gift.imageUrl as string,
        price: gift.price,
        lucky: isLuck,
        category: isLuck ? "luck" : isFamous ? "famous" : stableCategory(gift.catalogId as string),
        mediaType: gift.mediaType,
      };
    }),
    [gifts],
  );

  const send = async (item: DemoGift, quantity: number, recipientIds: string[]) => {
    const gift = gifts.find((candidate) => candidate.catalogId === item.id);
    const seats = recipientIds
      .map((id) => recipients.find((recipient) => recipient.id === id)?.seat)
      .filter((seat): seat is number => typeof seat === "number");
    if (!gift || !seats.length || sending) return false;
    setSending(true);
    try {
      return await onSendGift(gift, quantity, seats);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="gift-box-original-overlay" dir="rtl">
      <button type="button" className="gift-box-original-close" aria-label="إغلاق صندوق الهدايا" onClick={onClose}>×</button>
      <div className="gift-box-original-host gift-stage">
        <GiftBox
          category={category}
          balance={balance}
          gifts={giftItems}
          recipients={recipientItems}
          onFilterChange={setCategory}
          onSendGift={send}
        />
      </div>
    </div>
  );
}
