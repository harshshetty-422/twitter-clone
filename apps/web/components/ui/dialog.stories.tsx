import { expect, waitFor, within } from "storybook/test";
import preview from "../../.storybook/preview";
import { Button } from "./button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

const meta = preview.meta({
  title: "UI/Dialog",
  component: Dialog,
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Open dialog</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share this post</DialogTitle>
          <DialogDescription>
            Choose how you would like to share this post.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline">Copy link</Button>
          <Button>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Open dialog" });
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(trigger);

    const dialog = await body.findByRole("dialog");
    await expect(dialog).toHaveAccessibleName("Share this post");
    await expect(dialog).toHaveAccessibleDescription(
      "Choose how you would like to share this post.",
    );

    const copyLinkButton = body.getByRole("button", { name: "Copy link" });
    const shareButton = body.getByRole("button", { name: "Share" });
    const closeButton = body.getByRole("button", { name: "Close dialog" });

    await waitFor(() => expect(copyLinkButton).toHaveFocus());
    await userEvent.tab();
    await expect(shareButton).toHaveFocus();
    await userEvent.tab();
    await expect(closeButton).toHaveFocus();
    await userEvent.tab();
    await expect(copyLinkButton).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(closeButton).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    await waitFor(() =>
      expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  },
});

export const Confirmation = meta.story({
  render: () => (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Delete post</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this post?</DialogTitle>
          <DialogDescription>
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="destructive">Delete</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Delete post" });
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(trigger);

    await body.findByRole("dialog");
    const cancelButton = body.getByRole("button", { name: "Cancel" });
    await userEvent.click(cancelButton);

    await waitFor(() =>
      expect(body.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
});
