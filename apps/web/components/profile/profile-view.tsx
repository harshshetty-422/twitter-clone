import Link from "next/link";
import type { ProfileResponse } from "@twitter-clone/shared";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReactNode } from "react";

function ProfileHeader() {
  return <header className="flex items-center gap-4 border-b border-border px-page-gutter py-4 sm:px-page-gutter-md"><Link href="/" aria-label="Back to home" className="rounded-pill px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">←</Link><h1 className="text-xl font-bold">Profile</h1></header>;
}

export function ProfileView({ profile, viewerId, editControl, hidden = false }: { profile: ProfileResponse; viewerId: string; editControl?: ReactNode; hidden?: boolean }) {
  const owner = profile.id === viewerId;
  return <main hidden={hidden} id={hidden ? undefined : "main-content"} tabIndex={-1} className="min-h-screen border-x border-border outline-none">
    <ProfileHeader />
    <div aria-hidden="true" className="h-28 bg-muted sm:h-36" />
    <section className="px-page-gutter pb-6 sm:px-page-gutter-md" aria-label="Profile details">
      <div className="-mt-6 flex items-end justify-between gap-3"><Avatar name={profile.displayName} src={profile.avatarUrl ?? undefined} size="lg" className="ring-4 ring-background" />{owner && editControl}</div>
      <h2 className="mt-4 break-words text-xl font-bold">{profile.displayName}</h2><p className="break-all text-muted-foreground">@{profile.username}</p>
      {profile.bio && <p className="mt-4 whitespace-pre-wrap break-words">{profile.bio}</p>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm"><p><strong>{profile.followingCount}</strong> <span className="text-muted-foreground">Following</span></p><p><strong>{profile.followerCount}</strong> <span className="text-muted-foreground">Followers</span></p></div>
    </section>
    <section className="border-t border-border px-page-gutter py-8 sm:px-page-gutter-md" aria-labelledby="posts-title"><h2 id="posts-title" className="font-bold">Posts</h2><p className="mt-3 text-muted-foreground">Posts will appear here when this feature is ready.</p></section>
  </main>;
}

export function ProfileLoading() {
  return <main id="main-content" tabIndex={-1} className="min-h-screen border-x border-border outline-none"><ProfileHeader /><div role="status" aria-label="Loading profile" className="space-y-4 p-6"><Skeleton className="h-28 w-full" /><Skeleton className="h-12 w-12 rounded-full" /><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-32" /></div></main>;
}

export function ProfileProblem({ notFound, onRetry }: { notFound?: boolean; onRetry?: () => void }) {
  return <main id="main-content" tabIndex={-1} className="min-h-screen border-x border-border outline-none"><ProfileHeader /><section className="space-y-3 p-6" role="alert"><h2 className="text-xl font-bold">{notFound ? "Profile not found" : "Could not load profile"}</h2><p className="text-muted-foreground">{notFound ? "This profile is unavailable." : "Please try again."}</p>{!notFound && onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>}</section></main>;
}
