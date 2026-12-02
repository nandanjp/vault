import { useState } from "react";

type Mode = "light" | "dark";

/** The <head> script in index.html has already applied the stored choices. */
const currentMode = (): Mode => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function useTheme(): { theme: Mode; toggle: () => void } {
  const [theme, setTheme] = useState<Mode>(currentMode);

  const toggle = () => {
    const next: Mode = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Private mode: the choice lasts for this page view only.
    }
    setTheme(next);
  };

  return { theme, toggle };
}

/* Colour themes, independent of light and dark. "paper" is the plain one:
   white and warm grey with a blue accent. Each of the others sets the accent
   and washes every surface with it; the colours live in styles.css under
   [data-accent]. */
export const COLOURS = ["paper", "blue", "green", "purple", "pink", "orange", "red", "brown"] as const;
export type Colour = (typeof COLOURS)[number];
const COLOUR_KEY = "colour";

const currentColour = (): Colour => {
  const set = document.documentElement.dataset.accent as Colour | undefined;
  return set !== undefined && COLOURS.includes(set) ? set : "paper";
};

export function useColour(): { colour: Colour; choose: (next: Colour) => void } {
  const [colour, setColour] = useState<Colour>(currentColour);

  const choose = (next: Colour) => {
    // Paper is the absence of a theme, so the stylesheet's defaults apply.
    if (next === "paper") delete document.documentElement.dataset.accent;
    else document.documentElement.dataset.accent = next;
    try {
      localStorage.setItem(COLOUR_KEY, next);
    } catch {
      // Private mode: the choice lasts for this page view only.
    }
    setColour(next);
  };

  return { colour, choose };
}
