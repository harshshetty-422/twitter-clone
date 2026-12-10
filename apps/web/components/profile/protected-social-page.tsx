import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { ProfileProblem } from "./profile-view";
import { SocialList, SocialListLoading } from "./social-list";

async function ProtectedSocial({ params, direction }: { params: Promise<{ username: string }>; direction: "followers" | "following" }) {
  await connection();
  let client: Awaited<ReturnType<typeof createClient>>;
  try { client = await createClient(); } catch { return <ProfileProblem />; }
  const access = await getProtectedPageAccess(async () => client);
  if (access === "login") redirect("/login");
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <ProfileProblem />;
  let viewerId: string | undefined;
  try { const { data, error } = await client.auth.getUser(); if (!error && data.user?.email_confirmed_at && !data.user.is_anonymous) viewerId = data.user.id; } catch { /* Fail closed. */ }
  if (!viewerId) return <ProfileProblem />;
  const { username } = await params;
  return <SocialList viewerId={viewerId} username={username} direction={direction} />;
}
export function ProtectedSocialPage({ params, direction }: { params: Promise<{ username: string }>; direction: "followers" | "following" }) {
  return <Suspense fallback={<SocialListLoading />}><ProtectedSocial params={params} direction={direction} /></Suspense>;
}
