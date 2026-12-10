import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProtectedPageAccess } from "@/lib/auth/guards";
import { PostDetail } from "@/components/posts/post-detail";

async function ProtectedPost({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  let client: Awaited<ReturnType<typeof createClient>>;
  try { client = await createClient(); } catch { return <p role="alert">Unable to verify your session.</p>; }
  const access = await getProtectedPageAccess(async () => client);
  if (access === "login") redirect("/login");
  if (access === "onboarding") redirect("/onboarding");
  if (access !== "authorized") return <p role="alert">Unable to verify your session.</p>;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.email_confirmed_at || data.user.is_anonymous) return <p role="alert">Unable to verify your session.</p>;
  const { id } = await params;
  return <PostDetail viewerId={data.user.id} postId={id} />;
}
export default function PostPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p role="status" className="p-4">Loading post…</p>}><ProtectedPost params={params} /></Suspense>;
}
