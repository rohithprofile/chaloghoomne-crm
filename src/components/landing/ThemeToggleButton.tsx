"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLandingTheme } from "./useLandingTheme";

export interface ThemeToggleButtonProps {
  className?: string;
}

export function ThemeToggleButton({ className }: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useLandingTheme();
  const prefersReduced = useReducedMotion();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "fy-ghost h-9 w-9 p-0 text-[var(--fy-ink)]",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="sun"
            initial={prefersReduced ? false : { opacity: 0, rotate: -35, scale: 0.8 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, rotate: 35, scale: 0.8 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center justify-center"
          >
            <Sun className="h-4 w-4" strokeWidth={1.75} />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            initial={prefersReduced ? false : { opacity: 0, rotate: 35, scale: 0.8 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, rotate: -35, scale: 0.8 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center justify-center"
          >
            <Moon className="h-4 w-4" strokeWidth={1.75} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
