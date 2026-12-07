import { expect, waitFor, within } from "storybook/test";
import preview from "../../.storybook/preview";
import { Button } from "./button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

const meta = preview.meta({
  title: "UI/Tooltip",
  component: Tooltip,
  tags: ["autodocs"],
});

export const Default = meta.story({
  render: () => (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="outline">Post options</Button>
        </TooltipTrigger>
        <TooltipContent>More actions for this post</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole("button", { name: "Post options" });
    const body = within(canvasElement.ownerDocument.body);

    trigger.focus();
    const tooltip = await body.findByRole("tooltip");
    await expect(tooltip).toHaveTextContent("More actions for this post");
    await expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);

    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(body.queryByRole("tooltip")).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(trigger).not.toHaveAttribute("aria-describedby"),
    );
    await expect(trigger).toHaveFocus();

    trigger.blur();
    await userEvent.hover(trigger);
    const hoveredTooltip = await body.findByRole("tooltip");
    await expect(hoveredTooltip).toHaveTextContent(
      "More actions for this post",
    );

    await userEvent.unhover(trigger);
    await waitFor(() =>
      expect(body.queryByRole("tooltip")).not.toBeInTheDocument(),
    );
  },
});

export const Placements = meta.story({
  render: () => (
    <TooltipProvider delayDuration={0}>
      <div className="flex flex-wrap items-center justify-center gap-8 p-12">
        {(["top", "right", "bottom", "left"] as const).map((side) => (
          <Tooltip key={side}>
            <TooltipTrigger asChild>
              <Button variant="outline">{side}</Button>
            </TooltipTrigger>
            <TooltipContent side={side}>
              Tooltip on the {side}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  ),
});
