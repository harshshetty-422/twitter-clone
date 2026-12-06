import preview from "../.storybook/preview";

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

const colorTokens = [
  ["Brand", "var(--brand)"],
  ["Background", "var(--background)"],
  ["Foreground", "var(--foreground)"],
  ["Muted surface", "var(--muted)"],
  ["Muted text", "var(--muted-foreground)"],
  ["Border", "var(--border)"],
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
