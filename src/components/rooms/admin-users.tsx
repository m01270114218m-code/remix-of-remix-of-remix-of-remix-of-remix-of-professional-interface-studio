import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Search, UserRound, Fingerprint } from "lucide-react";
import { toast } from "sonner";

import { useAuthUser } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { banUser, unbanUser } from "@/lib/rooms-data";
import { UserDisplayName } from "./bits";

const db = supabase as any;
const card = "rounded-2xl bg-page p-3";
const primary = "h-10 rounded-full bg-teal px-4 text-sm font-bold text-on-media disabled:opacity-50";
const secondary = "h-9 rounded-full border border-teal px-3 text-sm font-bold text-teal disabled:opacity-50";

export function AdminUsers() {
  const queryClient = useQueryClient();
  const { user: actor } = useAuthUser();
  const [uid, setUid] = useState("");
  const [lookup, setLookup] = useState("");
  const [newUid, setNewUid] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<"coins" | "diamonds">("coins");
  const [reason, setReason] = useState("شحن من لوحة الإدارة");

  const profile = useQuery({
    queryKey: ["admin-user-lookup", lookup],
    enabled: /^\\d+$/.test(lookup),
    queryFn: async () => {
      const { data, error } = await db.from("profiles")
        .select("id,uid,display_name,name,avatar_url,avatar,banned")
        .eq("uid", Number(lookup)).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const wallet = await db.from("wallets").select("coins,diamonds").eq("user_id", data.id).maybeSingle();
      if (wallet.error) throw wallet.error;
      return { ...data, coins: wallet.data?.coins ?? 0, diamonds: wallet.data?.diamonds ?? 0, banned: !!data.banned };
    },
  });

  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["admin-user-lookup", lookup] });

  const assignUid = useMutation({
    mutationFn: async () => {
      const target = profile.data;
      const value = Number(newUid);
      if (!target) throw new Error("ابحث عن المستخدم أولاً");
      if (!/^\\d+$/.test(newUid.trim()) || !Number.isSafeInteger(value) || value <= 0) {
        throw new Error("أدخل UID رقميًا صحيحًا");
      }
      if (value === Number(target.uid)) throw new Error("هذا هو UID الحالي بالفعل");
      const { data, error } = await db.rpc("admin_set_user_uid", {
        p_user_id: target.id,
        p_new_uid: value,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      const value = String(Number(newUid));
      toast.success("تم تعيين UID الجديد للحساب");
      setUid(value);
      setLookup(value);
      setNewUid("");
      await queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تغيير UID"),
  });

  const charge = useMutation({
    mutationFn: async () => {
      const target = profile.data;
      const value = Number(amount);
      if (!target) throw new Error("ابحث عن المستخدم أولاً");
      if (!Number.isSafeInteger(value) || value <= 0) throw new Error("أدخل مبلغًا صحيحًا أكبر من صفر");
      if (reason.trim().length < 3) throw new Error("اكتب سبب الشحن");
      const { data, error } = await db.rpc("admin_adjust_wallet", {
        p_user_id: target.id,
        p_currency: currency,
        p_amount: value,
        p_reason: reason.trim(),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      toast.success("تم شحن رصيد الحساب بنجاح");
      setAmount("");
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["wallet"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر شحن الحساب"),
  });

  const ban = useMutation({
    mutationFn: async (blocked: boolean) => {
      if (!profile.data || !actor?.id) throw new Error("المستخدم غير محدد");
      if (blocked) await banUser(actor.id, profile.data.id);
      else await unbanUser(profile.data.id);
    },
    onSuccess: async (_data, blocked) => {
      toast.success(blocked ? "تم حظر الحساب من التطبيق" : "تم فك حظر الحساب");
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["bans"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "تعذر تحديث الحظر"),
  });

  const target = profile.data;
  return (
    <div className="space-y-3">
      <form className={card + " space-y-2"} onSubmit={(event) => { event.preventDefault(); setLookup(uid.trim()); }}>
        <h2 className="flex items-center gap-2 font-bold"><Search className="size-4" /> البحث عن حساب بواسطة UID</h2>
        <input value={uid} onChange={(event) => setUid(event.target.value)} inputMode="numeric" placeholder="UID المستخدم" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
        <button className={primary + " w-full"} type="submit" disabled={!/^\\d+$/.test(uid.trim())}>بحث عن الحساب</button>
      </form>

      {lookup && (profile.isPending ? <p className="py-5 text-center text-sm text-ink-soft">جارٍ البحث…</p> : profile.isError ? <p role="alert" className="py-5 text-center text-sm text-destructive">تعذر تحميل الحساب</p> : !target ? <p className="py-5 text-center text-sm text-ink-soft">لا يوجد حساب بهذا UID</p> : (
        <>
          <section className={card + " space-y-3"}>
            <div className="flex items-center gap-3">
              {target.avatar_url || target.avatar ? <img src={target.avatar_url || target.avatar} alt="" className="size-12 rounded-full object-cover" /> : <span className="grid size-12 place-items-center rounded-full bg-surface"><UserRound className="size-6" /></span>}
              <div className="min-w-0 flex-1">
                <UserDisplayName name={target.display_name || target.name || "مستخدم"} className="text-start" />
                <p className="text-xs text-ink-soft" dir="ltr">UID: {target.uid}</p>
              </div>
              <span className={target.banned ? "rounded-full bg-destructive/10 px-2 py-1 text-xs font-bold text-destructive" : "rounded-full bg-teal/10 px-2 py-1 text-xs font-bold text-teal"}>{target.banned ? "محظور" : "نشط"}</span>
            </div>
            <form className="space-y-2 rounded-xl bg-surface p-3" onSubmit={(event) => { event.preventDefault(); assignUid.mutate(); }}>
              <h3 className="flex items-center gap-2 text-sm font-bold"><Fingerprint className="size-4" /> تعيين UID مميز للمستخدم</h3>
              <input value={newUid} onChange={(event) => setNewUid(event.target.value)} inputMode="numeric" placeholder={String(target.uid)} className="h-10 w-full rounded-xl bg-page px-3 text-sm" />
              <p className="text-xs text-ink-soft">سيصبح المعرّف الجديد هو المستخدم في الملف الشخصي والبحث وتسجيل الدخول.</p>
              <button type="submit" disabled={assignUid.isPending || !/^\\d+$/.test(newUid.trim())} className={primary + " w-full"}>{assignUid.isPending ? "جارٍ حفظ UID…" : "حفظ UID الجديد"}</button>
            </form>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-surface p-2"><p className="text-xs text-ink-soft">العملات</p><p className="font-bold">{target.coins.toLocaleString("en-US")}</p></div>
              <div className="rounded-xl bg-surface p-2"><p className="text-xs text-ink-soft">الماسات</p><p className="font-bold">{target.diamonds.toLocaleString("en-US")}</p></div>
            </div>
            <button type="button" disabled={ban.isPending} onClick={() => ban.mutate(!target.banned)} className={target.banned ? secondary + " w-full" : "h-9 w-full rounded-full border border-destructive px-3 text-sm font-bold text-destructive disabled:opacity-50"}>
              {target.banned ? "فك حظر الحساب" : "حظر الحساب"}
            </button>
          </section>

          <form className={card + " space-y-2"} onSubmit={(event) => { event.preventDefault(); charge.mutate(); }}>
            <h2 className="flex items-center gap-2 font-bold"><Coins className="size-4" /> شحن رصيد المستخدم</h2>
            <div className="grid grid-cols-2 gap-2">
              <select value={currency} onChange={(event) => setCurrency(event.target.value as "coins" | "diamonds")} className="h-10 rounded-xl bg-surface px-3 text-sm">
                <option value="coins">عملات</option>
                <option value="diamonds">ماسات</option>
              </select>
              <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="numeric" placeholder="الكمية" className="h-10 rounded-xl bg-surface px-3 text-sm" />
            </div>
            <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={120} placeholder="سبب الشحن" className="h-10 w-full rounded-xl bg-surface px-3 text-sm" />
            <button type="submit" disabled={charge.isPending} className={primary + " w-full"}>{charge.isPending ? "جارٍ تنفيذ الشحن…" : "تأكيد الشحن"}</button>
          </form>
        </>
      ))}
    </div>
  );
}
