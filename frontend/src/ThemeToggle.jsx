import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const themeKey = "gmp:theme";

export default function ThemeToggle() {
  const [preference, setPreference] = useState(null);
  const [systemDark, setSystemDark] = useState(false);
  const dark = preference === null ? systemDark : preference === "dark";

  useEffect(() => {
    try {
      const saved = localStorage.getItem(themeKey);
      if (saved === "light" || saved === "dark") setPreference(saved);
    } catch {
      // The device preference still applies when storage is unavailable.
    }

    const scheme = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!scheme) return;
    const update = () => setSystemDark(scheme.matches);
    update();
    scheme.addEventListener("change", update);
    return () => scheme.removeEventListener("change", update);
  }, []);

  function toggleTheme() {
    const next = dark ? "light" : "dark";
    setPreference(next);
    try {
      localStorage.setItem(themeKey, next);
    } catch {
      // The selected theme still applies for this visit.
    }
  }

  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label="Modo oscuro"
      aria-pressed={dark}
      title="Modo oscuro"
      onClick={toggleTheme}
    >
      {dark ? (
        <Sun size={18} aria-hidden="true" />
      ) : (
        <Moon size={18} aria-hidden="true" />
      )}
    </button>
  );
}
