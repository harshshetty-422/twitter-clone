import { Skeleton } from "@/components/ui/skeleton";

export function PostCardSkeleton() {
  return <div aria-hidden="true" className="flex gap-3 border-t border-border px-page-gutter py-4 sm:px-page-gutter-md">
    <Skeleton className="size-10 shrink-0 rounded-full" />
    <div className="min-w-0 flex-1 space-y-2"><div className="flex items-center gap-1.5"><Skeleton className="h-4 w-24 max-w-[35%]" /><Skeleton className="h-4 w-20 max-w-[30%]" /><Skeleton className="h-4 w-8" /></div><Skeleton className="h-4 w-full max-w-80" /><Skeleton className="h-4 w-3/5" /></div>
    <Skeleton className="size-9 shrink-0 rounded-full" />
  </div>;
}

export function PostsLoading() {
  return <div role="status" aria-label="Loading posts"><span className="sr-only">Loading posts…</span><PostCardSkeleton /><PostCardSkeleton /></div>;
}
