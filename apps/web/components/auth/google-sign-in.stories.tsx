import { expect, fn } from "storybook/test";
import preview from "../../.storybook/preview";
import { GoogleSignIn } from "./google-sign-in";

const meta = preview.meta({ title: "Auth/Google sign-in", component: GoogleSignIn, tags: ["autodocs"] });
export const Default = meta.story({ args: { onStart: fn() } });
export const Loading = meta.story({
  args: { onStart: fn() },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue with Google" }));
    await expect(canvas.getByRole("button", { name: "Connecting..." })).toBeDisabled();
    await expect(args.onStart).toHaveBeenCalledOnce();
  },
});
