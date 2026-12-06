import preview from "../../.storybook/preview";
import { Label } from "./label";
import { Textarea } from "./textarea";

const meta = preview.meta({
  title: "UI/Textarea",
  component: Textarea,
  tags: ["autodocs"],
});

export const Default = meta.story({
  args: {
    "aria-label": "Short message",
    placeholder: "Write a short message...",
  },
});

export const Disabled = meta.story({
  args: {
    "aria-label": "Unavailable message",
    disabled: true,
    placeholder: "This field is unavailable",
  },
});

export const Invalid = meta.story({
  render: () => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="invalid-bio">Bio</Label>
      <Textarea
        aria-describedby="invalid-bio-message"
        aria-invalid="true"
        id="invalid-bio"
        defaultValue="This text is too long for the current limit."
      />
      <p className="text-sm text-destructive" id="invalid-bio-message">
        This value is not valid.
      </p>
    </div>
  ),
});

export const LabeledExample = meta.story({
  render: () => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="bio">Bio</Label>
      <Textarea id="bio" maxLength={280} placeholder="Tell people about you" />
    </div>
  ),
});
