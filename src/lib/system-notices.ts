import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuthUser } from "@/hooks/use-auth";

export interface SystemNotice {
  id: string;
  title?: string;
  body: string;
  action?: string;
}

export interface NoticeGroup {
  label: string;
  notices: SystemNotice[];
}

export async function fetchSystemNoticeGroups(userId: string): Promise<NoticeGroup[]> {
  const { data, error } = await (supabase as any)
    .from("app_notifications")
    .select("id,title,body,kind,created_at")
    .in("kind", ["notification", "official"])
    .or(`user_id.eq.${userId},user_id.is.null`)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  const groups = new Map<string, SystemNotice[]>();
  for (const row of data ?? []) {
    const date = new Date(row.created_at);
    const label = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(date).replaceAll("/", "-");
    const notices = groups.get(label) ?? [];
    notices.push({ id: row.id, title: row.title || undefined, body: row.body || "" });
    groups.set(label, notices);
  }
  return [...groups].map(([label, notices]) => ({ label, notices }));
}

export function useSystemNotices() {
  const { user, loading } = useAuthUser();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`system-notices:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_notifications" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["messages", "system-notices", user.id] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  return useQuery({
    queryKey: ["messages", "system-notices", user?.id],
    enabled: !loading && !!user?.id,
    queryFn: () => fetchSystemNoticeGroups(user!.id),
    staleTime: 30_000,
  });
}

export const noticeGroups: NoticeGroup[] = [
  {
    label: "26-12-25",
    notices: [
      { id: "n1", body: "تهانينا! تقديرا للمستخدمين النشطين، قمنا بإعداد عرض خاص لك، تعال وألق نظرة ~", action: "اذهب للتحقق" },
      { id: "n2", title: "تمت الموافقة على الصورة الرمزية", body: "تمت الموافقة على صورتك الرمزية الجديدة. يمكن للمستخدمين الآخرين رؤيتها الآن!" },
      { id: "n3", title: "تمت الموافقة على الاسم المستعار", body: "تمت الموافقة على الاسم المستعار الجديد. يمكن للمستخدمين الآخرين رؤيته الآن!" },
    ],
  },
  {
    label: "23:35",
    notices: [
      { id: "n4", body: "تهانينا! تقديرا للمستخدمين النشطين، قمنا بإعداد عرض خاص لك، تعال وألق نظرة ~", action: "اذهب للتحقق" },
    ],
  },
];

export const latestNotice = "تهانينا! تقديرا للمستخدمين النشطين، قمنا بإعداد عرض خاص لك";
