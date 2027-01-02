"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Viewer } from "@/components/gallery/viewer";
import { pageSrc, type Issue } from "@/features/issues/issue";
import { useBackStep } from "@/lib/use-back-step";

const Open = createContext<(page: number, from?: HTMLElement | null) => void>(() => {});
/** Opens the issue at a page. Given the small page that was tapped, it grows out of it. */
export const useReader = () => useContext(Open);

export function Reader({ issue, children }: { issue: Issue; children: ReactNode }) {
  const [at, setAt] = useState<number | null>(null);
  const from = useRef<{ at: number; el: HTMLElement } | null>(null);
  const focus = useRef<HTMLElement | null>(null);
  const { step, back } = useBackStep();
  const pages = useMemo(() => issue.titles.map((title, i) => ({ id: String(i + 1), alt: `Page ${i + 1}${title ? `: ${title}` : ""}`, preview: true })), [issue.titles]);
  const open = useCallback((page: number, el?: HTMLElement | null) => {
    from.current = el?.querySelector("img") ? { at: page - 1, el } : null;
    focus.current = document.activeElement as HTMLElement | null;
    step();
    setAt(page - 1);
  }, [step]);
  // Only the page it was opened from has a place to go back to. Any other fades.
  const thumb = useCallback((i: number) => (from.current?.at === i && from.current.el.isConnected ? from.current.el : null), []);
  const src = useCallback((id: string, width: 640 | 1600) => pageSrc(issue.version, Number(id), width), [issue.version]);
  const shut = useCallback(() => {
    back();
    setAt(null);
    requestAnimationFrame(() => focus.current?.focus({ preventScroll: true }));
  }, [back]);
  return (
    <Open value={open}>
      {children}
      {at !== null && <Viewer photos={pages} total={pages.length} title={issue.name} at={at} thumb={thumb} onMove={setAt} onStay={step} onClose={shut} src={src} noun="page" shape={issue} />}
    </Open>
  );
}

export function ReadButton({ page, children, className = "" }: { page: number; children: ReactNode; className?: string }) {
  const open = useReader();
  return <button type="button" className={`button ${className}`} onClick={() => open(page)}>{children}</button>;
}
