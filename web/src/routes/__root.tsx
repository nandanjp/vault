import { createRootRoute, Outlet } from "@tanstack/react-router";
import { TooltipProvider } from "@/ui/tooltip.tsx";

export const Route = createRootRoute({
  component: () => (
    <TooltipProvider>
      <Outlet />
    </TooltipProvider>
  ),
});
