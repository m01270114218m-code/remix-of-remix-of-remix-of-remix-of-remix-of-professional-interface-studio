import { useState } from "react";
import { GiftBox } from "@/components/gift-box-original";
import "./gift-box-original.css";

export function GiftBoxOriginalPanel({ onClose, balance }: { onClose: () => void; balance: number }) {
  const [category, setCategory] = useState("all");
  return (
    <div className="gift-box-original-overlay" dir="rtl">
      <button type="button" className="gift-box-original-close" aria-label="إغلاق صندوق الهدايا" onClick={onClose}>×</button>
      <div className="gift-box-original-host gift-stage">
        <GiftBox category={category} balance={balance} onFilterChange={(nextCategory) => setCategory(nextCategory)} />
      </div>
    </div>
  );
}
