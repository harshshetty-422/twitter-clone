import preview from "../../.storybook/preview";
import { Input } from "./input";
import { Label } from "./label";

const meta = preview.meta({
  title: "UI/Label",
  component: Label,
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="display-name">Display name</Label>
      <Input id="display-name" placeholder="Your name" />
    </div>
  ),
});

export const DisabledControl = meta.story({
  render: () => (
    <div className="grid max-w-sm gap-2">
      <Input className="peer order-2" disabled id="disabled-name" />
      <Label className="order-1" htmlFor="disabled-name">
        Unavailable field
      </Label>
    </div>
  ),
});
