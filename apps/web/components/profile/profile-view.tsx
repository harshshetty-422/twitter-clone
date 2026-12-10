import Link from "next/link";
import type { ProfileResponse } from "@twitter-clone/shared";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReactNode } from "react";
import { PostCardSkeleton } from "@/components/posts/post-skeleton";

function ProfileHeader({ name = "Profile" }: { name?: string }) {
  return <header className="flex min-h-14 items-center gap-6 px-page-gutter py-2"><Link href="/" aria-label="Back to home" className="rounded-pill p-2 hover:bg-interaction-hover active:bg-interaction-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus">←</Link><h1 className="truncate text-xl font-bold">{name}</h1></header>;
}

export function ProfileView({ profile, viewerId, editControl, posts, hidden = false }: { profile: ProfileResponse; viewerId: string; editControl?: ReactNode; posts?: ReactNode; hidden?: boolean }) {
  void viewerId;
  return <main hidden={hidden} id={hidden ? undefined : "main-content"} tabIndex={-1} className="min-h-screen outline-none">
    <ProfileHeader name={profile.displayName} />
    <div aria-hidden="true" className="h-32 bg-secondary sm:h-48" />
    <section className="px-page-gutter pb-6 sm:px-page-gutter-md" aria-label="Profile details">
      <div className="-mt-12 flex items-end justify-between gap-3 sm:-mt-16"><Avatar name={profile.displayName} src={profile.avatarUrl ?? undefined} size="lg" className="size-24 text-3xl ring-4 ring-background sm:size-32" /><div className="pb-1">{editControl}</div></div>
      <h2 className="mt-3 break-words text-xl font-bold">{profile.displayName}</h2><p className="break-all text-muted-foreground">@{profile.username}</p>
      {profile.bio && <p className="mt-4 whitespace-pre-wrap break-words">{profile.bio}</p>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">{([ ["following", profile.followingCount, "Following"], ["followers", profile.followerCount, "Followers"] ] as const).map(([path, count, label]) => <Link key={path} href={`/profile/${encodeURIComponent(profile.username)}/${path}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-interaction-focus"><strong>{count}</strong> <span className="text-muted-foreground">{label}</span></Link>)}</div>
    </section>
    <section aria-labelledby="posts-title"><h2 id="posts-title" className="w-fit border-b-4 border-primary px-5 py-3 font-bold">Posts</h2>{posts}</section>
  </main>;
}

export function ProfileLoading() {
  return <main id="main-content" tabIndex={-1} className="min-h-screen outline-none"><div role="status" aria-label="Loading profile"><span className="sr-only">Loading profile…</span>
    <header aria-hidden="true" className="flex min-h-14 items-center gap-6 px-page-gutter py-2"><Skeleton className="size-10 rounded-full" /><Skeleton className="h-6 w-36" /></header>
    <Skeleton className="h-32 w-full rounded-none sm:h-48" />
    <div aria-hidden="true" className="px-page-gutter pb-6 sm:px-page-gutter-md"><div className="-mt-12 flex items-end justify-between gap-3 sm:-mt-16"><Skeleton className="relative size-24 rounded-full ring-4 ring-background sm:size-32" /><Skeleton className="mb-1 h-10 w-28 rounded-pill" /></div>
      <Skeleton className="mt-3 h-7 w-40 max-w-full" /><Skeleton className="mt-1 h-5 w-28 max-w-full" /><Skeleton className="mt-4 h-5 w-56 max-w-full" /><div className="mt-4 flex gap-5"><Skeleton className="h-5 w-24" /><Skeleton className="h-5 w-24" /></div></div>
    <div aria-hidden="true" className="w-fit border-b-4 border-primary px-5 py-3"><Skeleton className="h-6 w-12" /></div><PostCardSkeleton /><PostCardSkeleton />
  </div></main>;
}

export function ProfileProblem({ notFound, onRetry }: { notFound?: boolean; onRetry?: () => void }) {
  return <main id="main-content" tabIndex={-1} className="min-h-screen border-x border-border outline-none"><ProfileHeader /><section className="space-y-3 p-6" role="alert"><h2 className="text-xl font-bold">{notFound ? "Profile not found" : "Could not load profile"}</h2><p className="text-muted-foreground">{notFound ? "This profile is unavailable." : "Please try again."}</p>{!notFound && onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>}</section></main>;
}
