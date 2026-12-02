import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* A tooltip is a small overlay like any other: the theme's own surface and
   ink, lifted by the popover shadow. The kit drew it as a dark chip in both
   modes; here it follows light and dark, and the colour theme, like
   everything else. */

export const TooltipProvider = TooltipPrimitive.Provider;
export const TooltipRoot = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
    className,
    sideOffset = 6,
    ...props
}: ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>) {
    return (
        <TooltipPrimitive.Portal>
            <TooltipPrimitive.Content
                sideOffset={sideOffset}
                className={cn(
                    "z-50 bg-surface-overlay shadow-popover px-2 py-1 rounded-control",
                    "max-w-56 font-medium text-ink text-caption",
                    "data-[state=delayed-open]:animate-fade-in",
                    className,
                )}
                {...props}
            />
        </TooltipPrimitive.Portal>
    );
}

/** Convenience wrapper — the common case in one element. */
export function Tooltip({
    children,
    content,
    side = "top",
    shortcut,
    delayDuration = 400,
}: {
    children: ReactNode;
    content: ReactNode;
    side?: "top" | "right" | "bottom" | "left";
    shortcut?: string;
    delayDuration?: number;
}) {
    return (
        <TooltipRoot delayDuration={delayDuration}>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <TooltipContent side={side}>
                {content}
                {shortcut && (
                    <span className="ml-1.5 text-ink-tertiary">{shortcut}</span>
                )}
            </TooltipContent>
        </TooltipRoot>
    );
}
