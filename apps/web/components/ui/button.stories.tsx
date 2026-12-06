import preview from "../../.storybook/preview";
import { Button } from "./button";

const meta = preview.meta({
  title: "UI/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "secondary", "outline", "ghost", "destructive"],
    },
    size: {
      control: "select",
      options: ["sm", "default", "lg", "icon"],
    },
  },
});

export const Primary = meta.story({
  args: { children: "Post" },
});

export const Variants = meta.story({
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="destructive">Destructive</Button>
    </div>
  ),
});

export const Sizes = meta.story({
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm">Small</Button>
      <Button>Default</Button>
      <Button size="lg">Large</Button>
      <Button
        aria-label="Open options"
        size="icon"
        variant="outline"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="1.75" />
          <circle cx="12" cy="12" r="1.75" />
          <circle cx="19" cy="12" r="1.75" />
        </svg>
      </Button>
    </div>
  ),
});

export const Disabled = meta.story({
  args: { children: "Unavailable", disabled: true },
});

export const Loading = meta.story({
  args: { children: "Posting", loading: true, "aria-busy": false },
});

export const FormTypes = meta.story({
  render: () => (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <Button>Default button</Button>
      <Button type="submit">Submit</Button>
      <Button type="reset" variant="outline">
        Reset
      </Button>
    </form>
  ),
});
