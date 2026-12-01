import { useState } from "react";

type Theme = "light" | "dark";

/** The <head> script in index.html has already applied the stored choice. */
const current = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(current);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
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
