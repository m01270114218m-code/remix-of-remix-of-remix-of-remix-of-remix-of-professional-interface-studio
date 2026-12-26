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

export const noticeGroups: NoticeGroup[] = [
  {
    label: "26-12-25",
    notices: [
      {
        id: "n1",
        body: "تهانينا! تقديرا للمستخدمين النشطين، قمنا بإعداد عرض خاص لك، تعال وألق نظرة ~",
        action: "اذهب للتحقق",
      },
      {
        id: "n2",
        title: "تمت الموافقة على الصورة الرمزية",
        body: "تمت الموافقة على صورتك الرمزية الجديدة. يمكن للمستخدمين الآخرين رؤيتها الآن!",
      },
      {
        id: "n3",
        title: "تمت الموافقة على الاسم المستعار",
        body: "تمت الموافقة على الاسم المستعار الجديد. يمكن للمستخدمين الآخرين رؤيته الآن!",
      },
    ],
  },
  {
    label: "23:35",
    notices: [
      {
        id: "n4",
        body: "تهانينا! تقديرا للمستخدمين النشطين، قمنا بإعداد عرض خاص لك، تعال وألق نظرة ~",
        action: "اذهب للتحقق",
      },
    ],
  },
];

export const latestNotice = "تهانينا! تقديرا للمستخدمين النشطين، قمنا بإعداد عرض خاص لك";
