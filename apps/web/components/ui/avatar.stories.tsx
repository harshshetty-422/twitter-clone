import { useState } from "react";
import preview from "../../.storybook/preview";
import { Button } from "./button";
import { Avatar } from "./avatar";

const imageSource =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%231d9bf0'/%3E%3Ccircle cx='32' cy='24' r='12' fill='white'/%3E%3Cpath d='M8 64c2-16 12-24 24-24s22 8 24 24' fill='white'/%3E%3C/svg%3E";
const failedImageSource = "data:image/png;base64,invalid";

const meta = preview.meta({
  title: "UI/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  argTypes: {
    size: {
      control: "select",
      options: ["sm", "default", "lg"],
    },
  },
});

export const Default = meta.story({
  args: { name: "Alex Morgan", src: imageSource },
});

export const InitialsFallback = meta.story({
  args: { name: "Alex Morgan" },
});

export const FailedImage = meta.story({
  args: { name: "Alex Morgan", src: failedImageSource },
});

export const Sizes = meta.story({
  render: () => (
    <div className="flex items-center gap-4">
      <Avatar name="Sam Rivera" size="sm" />
      <Avatar name="Alex Morgan" />
      <Avatar name="Jordan Lee" size="lg" />
    </div>
  ),
});

function SourceTransitionExample() {
  const [src, setSrc] = useState(failedImageSource);

  return (
    <div className="flex flex-col items-start gap-4">
      <div className="flex items-center gap-4">
        <Avatar name="Alex Morgan" src={src} />
        <span aria-live="polite" className="text-sm text-muted-foreground">
          {src === imageSource
            ? "Working image source B is selected."
            : "Broken image source A is selected; initials appear after failure."}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setSrc(imageSource)} size="sm">
          Use working source B
        </Button>
        <Button
          onClick={() => setSrc(failedImageSource)}
          size="sm"
          variant="outline"
        >
          Return to source A
        </Button>
      </div>
    </div>
  );
}

export const SourceTransitions = meta.story({
  render: () => <SourceTransitionExample />,
  parameters: {
    docs: {
      description: {
        story:
          "Starts with a failed source A. Switch to working source B, then return to A to retry it.",
      },
    },
  },
});
