import { expect, fn } from "storybook/test";
import preview from "../../.storybook/preview";
import { OnboardingForm } from "./onboarding-form";
const meta = preview.meta({ title: "Auth/Onboarding form", component: OnboardingForm, tags: ["autodocs"] });
export const Default = meta.story({ args: { submit: async () => "success", onSuccess: () => {} } });
export const Validation = meta.story({ args: { submit: async () => "success" }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Username"), "UP");
  await userEvent.click(canvas.getByRole("button", { name: "Complete profile" }));
  await expect(canvas.getByText("Use 3-15 lowercase letters, numbers or underscores.")).toBeVisible();
  await expect(canvas.getByText("Enter a display name of 1-50 characters containing visible text.")).toBeVisible();
} });
export const Duplicate = meta.story({ args: { submit: async () => "duplicate" }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Username"), "test_user");
  await userEvent.type(canvas.getByLabelText("Display name"), "Test User");
  await userEvent.click(canvas.getByRole("button", { name: "Complete profile" }));
  await expect(await canvas.findByText(/Username is unavailable/)).toBeVisible();
} });
export const Loading = meta.story({ args: { submit: () => new Promise(() => {}) }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Username"), "test_user");
  await userEvent.type(canvas.getByLabelText("Display name"), "Test User");
  await userEvent.click(canvas.getByRole("button", { name: "Complete profile" }));
  await expect(canvas.getByRole("button", { name: "Saving..." })).toBeDisabled();
} });

export const Success = meta.story({ args: { submit: async () => "success", onSuccess: fn() }, play: async ({ canvas, userEvent, args }) => {
  await userEvent.type(canvas.getByLabelText("Username"), "test_user");
  await userEvent.type(canvas.getByLabelText("Display name"), "Test User");
  await userEvent.click(canvas.getByRole("button", { name: "Complete profile" }));
  await expect(args.onSuccess).toHaveBeenCalledOnce();
} });
export const Error = meta.story({ args: { submit: async () => "error" }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Username"), "test_user");
  await userEvent.type(canvas.getByLabelText("Display name"), "Test User");
  await userEvent.click(canvas.getByRole("button", { name: "Complete profile" }));
  await expect(await canvas.findByRole("alert")).toBeVisible();
} });
