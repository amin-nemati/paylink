import { headers } from "next/headers";
import { formatTime } from "@/app/ui/format";
import { Badge } from "@/components/ui/badge";
import { getAuth } from "@/server/auth";
import { PanelForm } from "../panel-form";
import { PanelList, type ListQuery } from "../panel-list";
import { revokeAccountSession } from "./profile-actions";

function deviceLabel(agent: string) {
  const browser = /Edg(?:A|iOS)?\//.test(agent) ? "Edge" : /Firefox\/|FxiOS\//.test(agent) ? "Firefox"
    : /Chrome\/|CriOS\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "مرورگر نامشخص";
  const device = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows"
    : /Macintosh/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "دستگاه نامشخص";
  return `${browser} · ${device}`;
}

export async function ActiveSessions({ ownerId, currentId, search, inSettings = false }: {
  ownerId: string; currentId?: string; search: ListQuery; inSettings?: boolean;
}) {
  const sessions = await getAuth().api.listSessions({ headers: await headers() }).catch(() => null);
  if (!sessions) return <p role="alert" className="text-sm text-destructive">نشست‌ها بارگذاری نشدند. صفحه را تازه‌سازی کنید.</p>;
  return (
    <PanelList label="نشست‌های فعال" path={inSettings ? "/dashboard/settings" : "/dashboard/account"}
        fixedQuery={inSettings ? { view: "security" } : undefined} search={inSettings ? { page: search.page } : search}
        hideFilters={inSettings}
        categories={{ current: "نشست فعلی", other: "سایر نشست‌ها" }}
        columns={["دستگاه و مرورگر", ...(inSettings ? ["آخرین زمان اتصال"] : ["آخرین به‌روزرسانی", "انقضا"]), "وضعیت", "عملیات"]}
        rows={sessions.filter(session => session.userId === ownerId).map(session => {
          const active = session.id === currentId;
          const device = deviceLabel(session.userAgent ?? "");
          return { id: session.id, date: session.updatedAt, search: device, category: active ? "current" : "other", pinned: inSettings && active,
            cells: [device, formatTime(session.updatedAt), ...(inSettings ? [] : [formatTime(session.expiresAt)]),
              <Badge key="status" variant="soft" color={active ? "info" : "success"}>{active ? "نشست فعلی" : "فعال"}</Badge>,
              active || !currentId ? "—" : <PanelForm key="revoke" compact destructive action={revokeAccountSession.bind(null, session.id)}
                mobileSheet={inSettings}
                triggerClassName={inSettings ? "border-[#E7000B] shadow-none hover:border-[#E7000B] dark:border-[#FF6467] dark:bg-[#161B22] dark:hover:border-[#FF6467]" : undefined}
                cancelClassName={inSettings ? "dark:bg-[#0F1318]" : undefined}
                confirmLabel={inSettings ? "پایان نشست" : undefined}
                submit="پایان نشست" confirm={inSettings
                  ? "این دستگاه برای دسترسی دوباره باید مجدد وارد داشبورد شود. آیا از این امر اطمینان دارید؟"
                  : "این دستگاه برای دسترسی دوباره به پنل باید وارد حساب شود."} />] };
        })} />
  );
}
