import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { ProfileLoading, ProfileProblem } from "@/components/profile/profile-view";
import { ProfileQuery } from "@/components/profile/profile-query";

async function ProtectedProfile({ params }: { params: Promise<{ username: string }> }) {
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
  return <ProfileQuery viewerId={viewerId} username={username} />;
}

export default function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  return <Suspense fallback={<ProfileLoading />}><ProtectedProfile params={params} /></Suspense>;
}
