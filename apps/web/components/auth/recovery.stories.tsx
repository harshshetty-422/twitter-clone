import { expect, fn } from "storybook/test";
import preview from "../../.storybook/preview";
import { ForgotPasswordForm } from "./forgot-password-form";
import { ResetPasswordForm } from "./reset-password-form";

const meta = preview.meta({ title: "Auth/Recovery", component: ForgotPasswordForm });
export const RequestSuccess = meta.story({ args: { submit: async () => true }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
  await userEvent.click(canvas.getByRole("button", { name: "Send recovery link" }));
  await expect(await canvas.findByRole("status")).toBeVisible();
} });
export const RequestLoading = meta.story({ args: { submit: () => new Promise<boolean>(() => {}) }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
  await userEvent.click(canvas.getByRole("button", { name: "Send recovery link" }));
  await expect(canvas.getByRole("button", { name: "Sending..." })).toBeDisabled();
} });
export const ResetValidation = meta.story({ render: () => <ResetPasswordForm submit={async () => "updated"} onSuccess={() => {}} />, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("New password"), "short");
  await userEvent.type(canvas.getByLabelText("Confirm password"), "other");
  await userEvent.click(canvas.getByRole("button", { name: "Update password" }));
  await expect(canvas.getByText("Use at least 8 characters.")).toBeVisible();
  await expect(canvas.getByText("Passwords do not match.")).toBeVisible();
} });
export const ResetSuccess = meta.story({ render: () => <ResetPasswordForm submit={async () => "updated"} onSuccess={fn()} />, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("New password"), "password123");
  await userEvent.type(canvas.getByLabelText("Confirm password"), "password123");
  await userEvent.click(canvas.getByRole("button", { name: "Update password" }));
  await expect(canvas.getByRole("button", { name: "Updating..." })).toBeDisabled();
} });
