import { ChevronsUpDown } from "lucide-react";
import { COLOURS, useColour, type Colour } from "@/lib/theme.ts";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/ui/dropdown-menu.tsx";

const label = (colour: Colour): string => colour.charAt(0).toUpperCase() + colour.slice(1);

// A dot in a theme's colour. It carries its own data-accent, so it shows that
// theme's colour whatever the page's theme is.
function Swatch({ colour }: { colour: Colour }) {
  return (
    <span
      data-accent={colour === "paper" ? undefined : colour}
      className={
        // Paper is the untinted page itself: white in light mode, near-black in dark.
        colour === "paper"
          ? "size-3 shrink-0 rounded-full bg-[#ffffff] shadow-[0_0_0_2px_var(--surface-overlay),0_0_0_3px_var(--hairline-strong)] dark:bg-[#191919]"
          : "size-3 shrink-0 rounded-full bg-accent shadow-[0_0_0_2px_var(--surface-overlay),0_0_0_3px_var(--hairline-strong)]"
      }
    />
  );
}

/* The colour theme: which colour the accent takes and washes the surfaces
   with. Separate from light and dark, and remembered per browser. */
export function ColourPicker() {
  const { colour, choose } = useColour();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Colour theme: ${label(colour)}`}
          className="flex h-[30px] w-full items-center gap-1.5 rounded-control px-2 text-sm font-medium text-ink-secondary transition-colors duration-100 hover:bg-tint-hover data-[state=open]:bg-tint-hover"
        >
          <span className="flex size-5 items-center justify-center">
            <Swatch colour={colour} />
          </span>
          <span className="min-w-0 flex-1 truncate text-left">Colour</span>
          <span className="text-ink-tertiary">{label(colour)}</span>
          <ChevronsUpDown className="size-3.5 text-ink-tertiary" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-[var(--radix-dropdown-menu-trigger-width)]">
        <DropdownMenuLabel>Colour theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={colour} onValueChange={(next) => choose(next as Colour)}>
          {COLOURS.map((c) => (
            <DropdownMenuRadioItem key={c} value={c}>
              <Swatch colour={c} />
              {label(c)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
