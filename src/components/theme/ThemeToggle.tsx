"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="text-[#6B7280] hover:text-[#1F2937] dark:text-[#CBD5E1] dark:hover:text-[#F8FAFC]"
      aria-label="Ganti mode tampilan"
      title="Ganti Mode Terang / Gelap"
    >
      <Moon className="h-4 w-4 block dark:hidden" />
      <Sun className="h-4 w-4 hidden dark:block" />
    </Button>
  );
}