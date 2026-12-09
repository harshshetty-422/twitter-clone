import preview from "../../.storybook/preview";
import { Skeleton } from "./skeleton";
import { PostsLoading } from "@/components/posts/post-skeleton";

const meta = preview.meta({
  title: "UI/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
});

export const Default = meta.story({
  args: { className: "h-4 w-48" },
});

export const FeedPlaceholder = meta.story({
  render: () => <div className="w-full max-w-md"><PostsLoading /></div>,
});
