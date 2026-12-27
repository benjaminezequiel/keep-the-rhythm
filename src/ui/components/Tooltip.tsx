import * as RadixTooltip from "@radix-ui/react-tooltip";
import React, { createContext, useContext } from "react";

/** Where tooltips are added. Set it for content that can open in another
 * Obsidian window; by default they go to the main window. */
export const TooltipContainer = createContext<HTMLElement | undefined>(
	undefined,
);

interface TooltipProps {
	content: React.ReactNode;
	children: React.ReactNode;
}

export const Tooltip = ({ content, children }: TooltipProps) => (
	<RadixTooltip.Root>
		<RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
		<RadixTooltip.Portal container={useContext(TooltipContainer)}>
			<RadixTooltip.Content
				className="tooltip-content"
				side="bottom"
				sideOffset={2}
				collisionPadding={8}
			>
				{content}
				<RadixTooltip.Arrow className="tooltip-arrow" />
			</RadixTooltip.Content>
		</RadixTooltip.Portal>
	</RadixTooltip.Root>
);
