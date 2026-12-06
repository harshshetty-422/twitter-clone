import preview from "../../.storybook/preview";
import { Input } from "./input";
import { Label } from "./label";

const meta = preview.meta({
  title: "UI/Input",
  component: Input,
  tags: ["autodocs"],
  argTypes: {
    type: {
      control: "select",
      options: ["text", "email", "password", "search", "url"],
    },
  },
});

export const Default = meta.story({
  args: { "aria-label": "Username", placeholder: "Enter a username" },
});

export const Disabled = meta.story({
  args: {
    "aria-label": "Unavailable username",
    placeholder: "Unavailable",
    disabled: true,
  },
});

export const Invalid = meta.story({
  render: () => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="invalid-email">Email address</Label>
      <Input
        aria-describedby="invalid-email-message"
        aria-invalid="true"
        defaultValue="not-an-email"
        id="invalid-email"
        type="email"
      />
      <p className="text-sm text-destructive" id="invalid-email-message">
        Enter a valid email address.
      </p>
    </div>
  ),
});

export const LabeledExample = meta.story({
  render: () => (
    <div className="grid max-w-sm gap-2">
      <Label htmlFor="username">Username</Label>
      <Input autoComplete="username" id="username" placeholder="@name" />
    </div>
  ),
});
