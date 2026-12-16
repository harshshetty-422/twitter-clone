import type { ComponentProps } from "react";
import { expect, fn } from "storybook/test";
import preview from "../../.storybook/preview";
import { AuthLandingPrototype } from "./auth-landing-prototype";
const meta = preview.meta({ title: "Auth/Landing prototype", component: AuthLandingPrototype, parameters: { layout: "fullscreen" }, args: { onGoogleSignIn: fn(), onEmailSignUp: fn(), onSignIn: fn() } });
function Page({ dark, args }: { dark?: boolean; args: ComponentProps<typeof AuthLandingPrototype> }) { return <div className={dark ? "dark" : ""}><AuthLandingPrototype {...args} /></div>; }
const story = (dark = false) => ({ render: (args: ComponentProps<typeof AuthLandingPrototype>) => <Page dark={dark} args={args} /> });
export const DesktopLight = meta.story(story()); export const DesktopDark = meta.story(story(true)); export const Laptop = meta.story(story()); export const TabletLandscape = meta.story(story()); export const TabletPortrait = meta.story(story(true)); export const MobileWelcomeLight = meta.story(story()); export const MobileWelcomeDark = meta.story(story(true));
export const MobileSignIn = meta.story({ ...story(), args: { initialMobileView: "sign-in" } }); export const MobileRegistration = meta.story({ ...story(true), args: { initialMobileView: "register" } });
export const NarrowMobile = meta.story({ ...story(), play: async ({ canvas, userEvent, args }) => { await userEvent.click(canvas.getByRole("button", { name: "Sign up with email" })); await expect(args.onEmailSignUp).toHaveBeenCalledOnce(); await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth); } });
