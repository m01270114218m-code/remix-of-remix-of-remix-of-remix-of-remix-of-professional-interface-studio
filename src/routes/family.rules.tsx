import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { ScreenHeader } from "@/components/rooms/screen-header";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/family/rules")({
  head: () => screenHead("قواعد العائلة", "ما هي العائلة، كيف تنشئها وكيف تنضم إليها."),
  component: Rules,
});

const rules = [
  { q: "ما هي العائلة؟", a: "العائلة وسيلة تربط المستخدمين. بعد الانضمام إلى العائلة سيكون لديك هوية وأهداف مشتركة وستعملان معًا من أجل العائلة. يمكن الانضمام إلى عائلة واحدة فقط." },
  { q: "كيفية انشاء عائلة؟", a: "يمكن للمستخدمين النقر على «انشاء» في أسفل القائمة الشهرية لإنشاء عائلة، ثم اختيار شعار العائلة واسمها وملصقها. لكل حساب عائلة واحدة ينشئها." },
  { q: "كيفية الانضمام للعائلة؟", a: "للانضمام إلى عائلة اضغط على «اضافة» أسفل القائمة الشهرية ثم «طلب» بجانب العائلة. إذا كانت العائلة تطلب الموافقة يصل طلبك إلى مالكها ليقبله أو يرفضه، وإلا تنضم مباشرة." },
  { q: "ما هي خبرة العائلة؟", a: "بعد الانضمام للعائلة يمكن للمستخدمين كسب نقاط الخبرة من خلال إكمال المهام اليومية وإرسال الهدايا واستلامها. تُجمع نقاط الأعضاء في خبرة العائلة وترفع مستواها." },
  { q: "ما هو المهام اليومي للعائلة؟", a: "بعد الانضمام للعائلة يمكن للمستخدمين إكمال المهام المحددة كل يوم للحصول على نقاط الخبرة. تُحدَّث المهام يوميًا الساعة 0:00، وكلما أكملت أكثر جمعت أكثر." },
  { q: "ما هي هوية العائلة؟", a: "بعد إنشاء العائلة تصبح تلقائيًا مالك العائلة. يمكن لمالك العائلة تعديل الشعار والاسم والملصق والبيان والإعلان، وقبول الطلبات أو رفضها، وإزالة الأعضاء وحذف العائلة." },
  { q: "عدد مستويات العائلة", a: "يوجد 5 مستويات للعائلة. تتميز العائلات الكبيرة المستوى بشعار مخصص وعدد أعضاء أكثر." },
  { q: "المساهمة، المهام، تسجيل الدخول", a: "نجم المساهمة: أعلى خبرة مكتسبة داخل العائلة هذا الشهر Top1. نجم المهام: أكثر عدد إكمال المهام اليومي داخل العائلة هذا الشهر Top1." },
  { q: "ما هي غرفة العائلة؟", a: "غرف مالك العائلة وأعضائها تعتبر غرفًا عائلية وتظهر في صفحة العائلة تحت «غرفة العائلة»." },
  { q: "كم عدد أعضاء العائلة؟", a: "تتسع العائلة لثلاثين عضوًا. عند اكتمال العدد لا تُقبل طلبات جديدة حتى يغادر أحد الأعضاء." },
  { q: "كيف أغادر العائلة؟", a: "افتح صفحة عائلتك واضغط «مغادرة العائلة». مالك العائلة لا يغادرها، بل يحذفها من إعدادات العائلة." },
];

function Rule({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full rounded-lg bg-page px-3.5 py-3 text-start">
        <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <span className="text-[15px] font-bold">{q}</span>
          <ChevronLeft className={`size-5 text-ink-soft transition-transform ${open ? "-rotate-90" : ""}`} strokeWidth={2.4} />
        </span>
        <span className={`mt-1.5 block text-[13px] leading-6 text-ink-soft ${open ? "" : "line-clamp-2"}`}>{a}</span>
      </button>
    </li>
  );
}

function Rules() {
  return (
    <div className="min-h-dvh bg-stage">
      <main className="mx-auto min-h-dvh w-full max-w-[480px] bg-surface pb-10 font-sans text-ink">
        <ScreenHeader title="قواعد العائلة" back="family" />
        <ul className="mt-5 space-y-2.5 px-3">
          {rules.map((r) => (
            <Rule key={r.q} q={r.q} a={r.a} />
          ))}
        </ul>
      </main>
    </div>
  );
}
