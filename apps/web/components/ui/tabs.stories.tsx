import { expect } from "storybook/test";
import preview from "../../.storybook/preview";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "./tabs";

const meta = preview.meta({
  title: "UI/Tabs",
  component: Tabs,
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <Tabs className="w-full max-w-lg" defaultValue="posts">
      <TabsList aria-label="Profile activity">
        <TabsTrigger value="posts">Posts</TabsTrigger>
        <TabsTrigger value="replies">Replies</TabsTrigger>
        <TabsTrigger disabled value="media">
          Media
        </TabsTrigger>
      </TabsList>
      <TabsContent value="posts">Recent posts appear here.</TabsContent>
      <TabsContent value="replies">Recent replies appear here.</TabsContent>
      <TabsContent value="media">Shared media appears here.</TabsContent>
    </Tabs>
  ),
  play: async ({ canvas, userEvent }) => {
    const posts = canvas.getByRole("tab", { name: "Posts" });
    const replies = canvas.getByRole("tab", { name: "Replies" });

    await expect(posts).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Recent posts appear here.",
    );

    posts.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(replies).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Recent replies appear here.",
    );

    await userEvent.keyboard("{ArrowRight}");
    await expect(posts).toHaveFocus();
    await expect(canvas.getByRole("tab", { name: "Media" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  },
});

export const LineVariant = meta.story({
  render: () => (
    <Tabs className="w-full max-w-lg" defaultValue="for-you">
      <TabsList aria-label="Feed selection" variant="line">
        <TabsTrigger value="for-you">For you</TabsTrigger>
        <TabsTrigger value="following">Following</TabsTrigger>
      </TabsList>
      <TabsContent value="for-you">Recommended posts.</TabsContent>
      <TabsContent value="following">Posts from followed accounts.</TabsContent>
    </Tabs>
  ),
});

export const Vertical = meta.story({
  render: () => (
    <Tabs
      className="min-h-40 w-full max-w-lg"
      defaultValue="account"
      orientation="vertical"
    >
      <TabsList aria-label="Settings sections">
        <TabsTrigger value="account">Account</TabsTrigger>
        <TabsTrigger value="privacy">Privacy</TabsTrigger>
        <TabsTrigger value="notifications">Notifications</TabsTrigger>
      </TabsList>
      <TabsContent value="account">Account preferences.</TabsContent>
      <TabsContent value="privacy">Privacy preferences.</TabsContent>
      <TabsContent value="notifications">Notification preferences.</TabsContent>
    </Tabs>
  ),
  play: async ({ canvas, userEvent }) => {
    const account = canvas.getByRole("tab", { name: "Account" });
    const privacy = canvas.getByRole("tab", { name: "Privacy" });
    const notifications = canvas.getByRole("tab", { name: "Notifications" });

    await expect(account).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Account preferences.",
    );

    account.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(privacy).toHaveFocus();
    await expect(privacy).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Privacy preferences.",
    );

    await userEvent.keyboard("{ArrowDown}");
    await expect(notifications).toHaveFocus();
    await expect(notifications).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Notification preferences.",
    );

    await userEvent.keyboard("{ArrowDown}");
    await expect(account).toHaveFocus();
    await expect(account).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Account preferences.",
    );

    await userEvent.keyboard("{ArrowUp}");
    await expect(notifications).toHaveFocus();
    await expect(notifications).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(
      "Notification preferences.",
    );
  },
});
