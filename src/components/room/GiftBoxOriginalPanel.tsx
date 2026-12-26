import { useMemo, useState } from "react";
import { GiftBox, type GiftBoxRecipient } from "@/components/gift-box-original";
import type { DemoGift } from "@/components/gift-box-original-data";
import { giftBoxTabForGift, type Gift } from "./data";
import "./gift-box-original.css";

type RoomRecipient = { id: string; seat: number; name: string; img: string };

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
  onSendGift: (gift: Gift, quantity: number, recipientIds: string[]) => Promise<boolean>;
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
      const isLuck = giftBoxTabForGift(gift) === "luck";
      return {
        id: gift.catalogId as string,
        name: gift.name,
        image: gift.imageUrl as string,
        price: gift.price,
        lucky: isLuck,
        category: giftBoxTabForGift(gift),
        mediaType: gift.mediaType,
      };
    }),
    [gifts],
  );

  const send = async (item: DemoGift, quantity: number, recipientIds: string[]) => {
    const gift = gifts.find((candidate) => candidate.catalogId === item.id);
    const validRecipientIds = recipientIds.filter((id) => recipients.some((recipient) => recipient.id === id));
    if (!gift || !validRecipientIds.length || sending) return false;
    setSending(true);
    try {
      return await onSendGift(gift, quantity, validRecipientIds);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="gift-box-original-overlay" dir="rtl" onClick={onClose}>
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
