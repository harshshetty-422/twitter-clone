import preview from "../.storybook/preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { expect } from "storybook/test";

const meta = preview.meta({
  title: "Design System/Tokens",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A minimal check of the shared design tokens, Geist typography, and Storybook light/dark preview themes.",
      },
    },
  },
  tags: ["autodocs"],
});

export const Interactions = meta.story({
  render: () => <main className="min-h-screen space-y-6 bg-background p-8 text-foreground">
    <h1 className="text-xl font-bold">Interaction states</h1>
    <p className="text-sm text-muted-foreground">Hover, press, and use Tab to inspect neutral focus. Disabled actions do not respond.</p>
    <div className="flex flex-wrap gap-4"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button variant="outline">Outline</Button><Button variant="ghost">Ghost</Button><Button variant="destructive">Destructive</Button><Button disabled>Disabled</Button></div>
    <div className="max-w-xs"><Input aria-label="Example input" placeholder="Type here" /></div>
    <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline">Open menu</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuItem>Neutral action</DropdownMenuItem><DropdownMenuItem variant="destructive">Delete action</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  </main>,
  play: async ({ canvas }) => {
    const outline = canvas.getByRole("button", { name: "Outline" });
    await expect(outline).toHaveClass("hover:bg-interaction-hover");
    await expect(outline).not.toHaveClass("hover:ring-1");
    outline.focus(); await expect(outline).toHaveFocus();
    await expect(canvas.getByRole("button", { name: "Disabled" })).toBeDisabled();
  },
});

const colorTokens = [
  ["Brand", "var(--brand)"],
  ["Background", "var(--background)"],
  ["Foreground", "var(--foreground)"],
  ["Muted surface", "var(--muted)"],
  ["Muted text", "var(--muted-foreground)"],
  ["Border", "var(--border)"],
  ["Neutral hover", "var(--interaction-hover)"],
  ["Neutral active", "var(--interaction-active)"],
  ["Keyboard focus", "var(--interaction-focus)"],
  ["Destructive hover", "var(--destructive-hover)"],
  ["Destructive", "var(--destructive)"],
  ["Success", "var(--success)"],
  ["Warning", "var(--warning)"],
] as const;

export const Preview = meta.story({
  render: () => (
    <main className="min-h-screen bg-background p-page-gutter text-foreground md:p-page-gutter-md lg:p-page-gutter-lg">
      <section
        className="mx-auto rounded-xl border border-border bg-card p-6 shadow-card"
        style={{ maxWidth: "var(--content-column)" }}
      >
        <p className="text-sm font-medium text-muted-foreground">
          Design token verification
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Geist typography</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Switch the Storybook theme toolbar between light and dark to verify
          the shared CSS variables.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Neutral controls use neutral hover and active surfaces; keyboard focus uses a visible neutral ring. Primary and destructive actions retain blue and red states. Selected indicators remain brand blue.</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {colorTokens.map(([label, color]) => (
            <div
              className="overflow-hidden rounded-lg border border-border"
              key={label}
            >
              <div className="h-12" style={{ backgroundColor: color }} />
              <p className="p-3 text-sm">{label}</p>
            </div>
          ))}
        </div>
        <button
          className="mt-6 rounded-pill bg-primary px-5 py-2 font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline"
          type="button"
        >
          Brand action
        </button>
      </section>
    </main>
  ),
});
