import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft } from "lucide-react";

import mask from "@/assets/mask.webp";
import { SettingsScreen, SignInGate } from "@/components/rooms/settings-screen";
import { useAuthUser } from "@/hooks/use-auth";
import { screenHead } from "@/lib/head";
import { fetchProfile, keys } from "@/lib/rooms-data";

export const Route = createFileRoute("/settings/account")({
  head: () => screenHead("ربط الحساب", "طرق تسجيل الدخول المربوطة بحسابك."),
  component: () => (
    <SettingsScreen title="ربط الحساب">
      <SignInGate>{(userId) => <Account userId={userId} />}</SignInGate>
    </SettingsScreen>
  ),
});

function providerName(provider: string): string {
  if (provider === "google") return "Google";
  if (provider === "email") return "البريد الإلكتروني";
  if (provider.includes("lovable")) return "Lovable";
  return provider;
}

function Account({ userId }: { userId: string }) {
  const { user } = useAuthUser();
  const profile = useQuery({ queryKey: keys.profile(userId), queryFn: () => fetchProfile(userId) });
  const used = [...new Set((user?.identities ?? []).map((i) => i.provider))];
  const main = user?.app_metadata.provider;
  const providers = used.length > 0 ? used : main ? [main] : [];

  return (
    <div className="space-y-1.5">
      <Link to="/profile/$userId" params={{ userId }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-surface px-4 py-3.5">
        <img src={profile.data?.avatar_url ?? mask} alt="" referrerPolicy="no-referrer" className="size-14 rounded-full object-cover ring-2 ring-gold" />
        <span className="min-w-0">
          <span className="block truncate text-base font-bold">{profile.data?.display_name ?? "…"}</span>
          {profile.data ? (
            <span className="block text-[13px] text-ink-soft" dir="ltr" style={{ textAlign: "right" }}>
              UID:{profile.data.public_id}
            </span>
          ) : null}
        </span>
        <ChevronLeft className="size-5 text-ink-soft/50" />
      </Link>

      <dl className="bg-surface px-4 py-3.5">
        <dt className="text-[13px] text-ink-soft">البريد الإلكتروني</dt>
        <dd className="truncate text-[15px]" dir="ltr" style={{ textAlign: "right" }}>
          {user?.email ?? "—"}
        </dd>
      </dl>

      <section aria-label="طرق تسجيل الدخول">
        <h2 className="px-4 pb-1.5 pt-3 text-[13px] text-ink-soft">طرق تسجيل الدخول المربوطة</h2>
        <ul className="divide-y divide-page bg-surface">
          {providers.map((p) => (
            <li key={p} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-[15px]">
              <span className="truncate">{providerName(p)}</span>
              <span className="flex items-center gap-1 text-[13px] font-bold text-teal">
                <Check className="size-4" strokeWidth={3} />
                مربوط
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
