import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { LoginForm } from "./login-form";

const meta = preview.meta({ title: "Auth/Login form", component: LoginForm, tags: ["autodocs"] });
export const Default = meta.story({ args: { submit: async () => true, onSuccess: () => {} } });
export const Validation = meta.story({ args: { submit: async () => true, onSuccess: () => {} }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Email address"), "invalid");
  await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
  await expect(canvas.getByText("Enter a valid email address.")).toBeVisible();
  await expect(canvas.getByText("Enter your password.")).toBeVisible();
} });
export const Error = meta.story({ args: { submit: async () => false }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
  await userEvent.type(canvas.getByLabelText("Password"), "password123");
  await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
  await expect(await canvas.findByRole("alert")).toBeVisible();
} });
export const Loading = meta.story({ args: { submit: () => new Promise<boolean>(() => {}) }, play: async ({ canvas, userEvent }) => {
  await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
  await userEvent.type(canvas.getByLabelText("Password"), "password123");
  await userEvent.click(canvas.getByRole("button", { name: "Sign in" }));
  await expect(canvas.getByRole("button", { name: "Signing in?" })).toBeDisabled();
} });
