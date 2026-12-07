import { useState } from "react";
import { expect, waitFor, within } from "storybook/test";
import preview from "../../.storybook/preview";
import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const meta = preview.meta({
  title: "UI/Dropdown Menu",
  component: DropdownMenu,
  tags: ["autodocs"],
});

export const Actions = meta.story({
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          Account options
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Account</DropdownMenuLabel>
        <DropdownMenuItem>Profile</DropdownMenuItem>
        <DropdownMenuItem>Settings</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>More options</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Help center</DropdownMenuItem>
            <DropdownMenuItem>Keyboard shortcuts</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>Unavailable action</DropdownMenuItem>
        <DropdownMenuItem variant="destructive">Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Account options" });
    const body = within(canvasElement.ownerDocument.body);

    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");

    const menu = await body.findByRole("menu");
    await waitFor(() => expect(menu).toBeVisible());
    await expect(body.getByRole("menuitem", { name: "Profile" })).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    await expect(
      body.getByRole("menuitem", { name: "Settings" }),
    ).toHaveFocus();

    const moreOptions = body.getByRole("menuitem", { name: "More options" });
    await userEvent.keyboard("{ArrowDown}");
    await expect(moreOptions).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    const helpCenter = await body.findByRole("menuitem", {
      name: "Help center",
    });
    await waitFor(() => expect(helpCenter).toHaveFocus());

    await userEvent.keyboard("{ArrowDown}");
    await expect(
      body.getByRole("menuitem", { name: "Keyboard shortcuts" }),
    ).toHaveFocus();

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() =>
      expect(
        body.queryByRole("menuitem", { name: "Help center" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(moreOptions).toHaveFocus());

    await userEvent.keyboard("{ArrowDown}");
    await expect(
      body.getByRole("menuitem", { name: "Sign out" }),
    ).toHaveFocus();

    const disabledItem = body.getByRole("menuitem", {
      name: "Unavailable action",
    });
    await expect(disabledItem).toHaveAttribute("aria-disabled", "true");
    await expect(disabledItem).toHaveAttribute("data-disabled");
    await expect(getComputedStyle(disabledItem).pointerEvents).toBe("none");
    disabledItem.click();
    await expect(body.getByRole("menu")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument());
  },
});

function PreferenceMenu() {
  const [showNotifications, setShowNotifications] = useState(true);
  const [density, setDensity] = useState("comfortable");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">Display preferences</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Preferences</DropdownMenuLabel>
        <DropdownMenuCheckboxItem
          checked={showNotifications}
          onCheckedChange={setShowNotifications}
        >
          Show notifications
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup onValueChange={setDensity} value={density}>
          <DropdownMenuRadioItem value="comfortable">
            Comfortable
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const SelectionItems = meta.story({
  render: () => <PreferenceMenu />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Display preferences" });
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(trigger);
    const checkbox = await body.findByRole("menuitemcheckbox", {
      name: "Show notifications",
    });
    await expect(checkbox).toHaveAttribute("aria-checked", "true");
    await userEvent.click(checkbox);
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.click(trigger);
    const reopenedCheckbox = await body.findByRole("menuitemcheckbox", {
      name: "Show notifications",
    });
    await expect(reopenedCheckbox).toHaveAttribute("aria-checked", "false");

    const compactOption = body.getByRole("menuitemradio", { name: "Compact" });
    await expect(compactOption).toHaveAttribute("aria-checked", "false");
    await userEvent.click(compactOption);
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.click(trigger);
    await expect(
      await body.findByRole("menuitemcheckbox", {
        name: "Show notifications",
      }),
    ).toHaveAttribute("aria-checked", "false");
    await expect(
      body.getByRole("menuitemradio", { name: "Compact" }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      body.getByRole("menuitemradio", { name: "Comfortable" }),
    ).toHaveAttribute("aria-checked", "false");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  },
});
