import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { NotificationsLoading } from "@/components/notifications/notification-states";
import { NotificationsView } from "@/components/notifications/notifications-view";

async function ProtectedNotifications() {
  await connection(); const access = await getProtectedPageAccess();
  if (access === "login") redirect("/login");
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <main className="p-6"><p role="alert">Unable to verify your session. Please refresh and try again.</p></main>;
  return <NotificationsView />;
}
export default function NotificationsPage() { return <Suspense fallback={<NotificationsLoading />}><ProtectedNotifications /></Suspense>; }
