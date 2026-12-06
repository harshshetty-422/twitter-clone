import preview from "../../.storybook/preview";
import { Skeleton } from "./skeleton";

const meta = preview.meta({
  title: "UI/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
});

export const Default = meta.story({
  args: { className: "h-4 w-48" },
});

export const FeedPlaceholder = meta.story({
  render: () => (
    <div
      aria-label="Loading posts"
      className="flex w-full max-w-md gap-3"
      role="status"
    >
      <span className="sr-only">Loading posts</span>
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  ),
});
