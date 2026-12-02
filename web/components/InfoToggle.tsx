"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Small "i" button that opens a short explanation. Keyboard (Enter/Space, Escape closes) and screen-reader friendly. */
export function InfoToggle({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);
  return (
    <span ref={box} className="relative ml-1.5 inline-block align-middle">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-line text-[0.65rem] font-semibold italic leading-none text-muted hover:bg-surface2 hover:text-ink"
      >
        i
      </button>
      <span
        id={id}
        role="note"
        className={`absolute left-0 top-full z-20 mt-1 w-72 max-w-[80vw] space-y-1.5 rounded border border-line bg-surface p-2.5 text-xs font-normal not-italic text-ink shadow-lg ${open ? "block" : "hidden"}`}
      >
        {children}
      </span>
    </span>
  );
}
