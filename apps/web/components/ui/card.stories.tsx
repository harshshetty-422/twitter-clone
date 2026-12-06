import preview from "../../.storybook/preview";
import { Button } from "./button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card";

const meta = preview.meta({
  title: "UI/Card",
  component: Card,
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Recent post</CardTitle>
        <CardDescription>Posted by Alex Morgan</CardDescription>
      </CardHeader>
      <CardContent>
        Building a thoughtful design system one reusable component at a time.
      </CardContent>
      <CardFooter className="justify-between">
        <span className="text-sm text-muted-foreground">2 minutes ago</span>
        <Button size="sm" variant="outline">
          View post
        </Button>
      </CardFooter>
    </Card>
  ),
});
