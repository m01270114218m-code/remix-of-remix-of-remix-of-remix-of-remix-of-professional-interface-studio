import { createFileRoute } from "@tanstack/react-router";

import { SettingsScreen } from "@/components/rooms/settings-screen";
import { screenHead } from "@/lib/head";

export const Route = createFileRoute("/settings/privacy")({
  head: () => screenHead("بيان الخصوصية", "كيف يتعامل تطبيق غرف الصوت مع بياناتك."),
  component: Privacy,
});

const sections = [
  {
    title: "البيانات التي نحفظها",
    body: "عند تسجيل الدخول نحفظ اسمك وصورتك وبريدك الإلكتروني من الحساب الذي سجّلت به، وما تضيفه بنفسك: غرفتك، لحظاتك وصورها، إعجاباتك، الغرف التي تتابعها، قائمتك السوداء، إعدادات الإشعارات واقتراحاتك.",
  },
  {
    title: "ما يراه الآخرون",
    body: "اسمك وصورتك ومعرّفك ونبذتك وغرفتك ولحظاتك وعدد الإعجابات ظاهرة لكل الزوار. بريدك الإلكتروني، متابعاتك، قائمتك السوداء، إعداداتك واقتراحاتك لا يراها أحد غيرك.",
  },
  {
    title: "كيف نستخدم بياناتك",
    body: "نستخدم بياناتك لتشغيل التطبيق وعرض محتواك فقط، ولا نبيعها لأي طرف.",
  },
  {
    title: "التحكم في بياناتك",
    body: "يمكنك تعديل اسمك ونبذتك من ملفك الشخصي، وحذف لحظاتك في أي وقت، وإلغاء الحظر أو المتابعة متى شئت. لطلب حذف حسابك أرسل طلبك من صفحة الاقتراحات.",
  },
];

function Privacy() {
  return (
    <SettingsScreen title="بيان الخصوصية">
      <div className="space-y-1.5">
        {sections.map((s) => (
          <section key={s.title} className="bg-surface px-4 py-4">
            <h2 className="text-base font-bold text-teal-deep">{s.title}</h2>
            <p className="mt-1.5 text-[15px] leading-7 text-ink-soft">{s.body}</p>
          </section>
        ))}
      </div>
    </SettingsScreen>
  );
}
