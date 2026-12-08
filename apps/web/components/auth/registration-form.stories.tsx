import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import { RegistrationForm } from "./registration-form";

const meta = preview.meta({ title: "Auth/Registration form", component: RegistrationForm, tags: ["autodocs"] });

export const Default = meta.story({ args: { submit: async () => true } });

export const Validation = meta.story({
  args: { submit: async () => true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email address"), "invalid");
    await userEvent.type(canvas.getByLabelText("Password", { exact: true }), "short");
    await userEvent.type(canvas.getByLabelText("Confirm password"), "different");
    await userEvent.click(canvas.getByRole("button", { name: "Create account" }));
    await expect(canvas.getByText("Enter a valid email address.")).toBeVisible();
    await expect(canvas.getByText("Use at least 8 characters.")).toBeVisible();
  },
});

export const Success = meta.story({
  args: { submit: async () => true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
    await userEvent.type(canvas.getByLabelText("Password", { exact: true }), "password123");
    await userEvent.type(canvas.getByLabelText("Confirm password"), "password123");
    await userEvent.click(canvas.getByRole("button", { name: "Create account" }));
    await expect(await canvas.findByRole("status")).toBeVisible();
  },
});

export const Error = meta.story({
  args: { submit: async () => false },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
    await userEvent.type(canvas.getByLabelText("Password", { exact: true }), "password123");
    await userEvent.type(canvas.getByLabelText("Confirm password"), "password123");
    await userEvent.click(canvas.getByRole("button", { name: "Create account" }));
    await expect(await canvas.findByRole("alert")).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { submit: () => new Promise<boolean>(() => {}) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Email address"), "person@example.test");
    await userEvent.type(canvas.getByLabelText("Password", { exact: true }), "password123");
    await userEvent.type(canvas.getByLabelText("Confirm password"), "password123");
    await userEvent.click(canvas.getByRole("button", { name: "Create account" }));
    await expect(canvas.getByRole("button", { name: "Creating account…" })).toBeDisabled();
  },
});
