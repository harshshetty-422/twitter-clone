import preview from "../../.storybook/preview";
import { Separator } from "./separator";

const meta = preview.meta({
  title: "UI/Separator",
  component: Separator,
  tags: ["autodocs"],
  argTypes: {
    orientation: {
      control: "select",
      options: ["horizontal", "vertical"],
    },
    decorative: {
      control: "boolean",
    },
  },
});

export const Horizontal = meta.story({
  render: () => (
    <div className="w-full max-w-md space-y-3">
      <p className="text-sm">Profile details</p>
      <Separator />
      <p className="text-sm">Recent activity</p>
    </div>
  ),
});

export const Vertical = meta.story({
  render: () => (
    <div className="flex h-8 items-center gap-3">
      <span className="text-sm">Posts</span>
      <Separator orientation="vertical" />
      <span className="text-sm">Replies</span>
    </div>
  ),
});

export const Semantic = meta.story({
  render: () => (
    <div className="w-full max-w-md space-y-3">
      <p className="text-sm">Profile details</p>
      <Separator decorative={false} />
      <p className="text-sm">Recent activity</p>
    </div>
  ),
});
