"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalPortalProps {
  open: boolean;
  children: ReactNode;
}

/**
 * Renders modals directly on `document.body` so `position: fixed` is always anchored
 * to the true viewport (never trapped by transformed/animated ancestors) and locks
 * background body scrolling cleanly while open.
 */
export function ModalPortal({ open, children }: ModalPortalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open || !mounted || typeof document === "undefined") return null;

  return createPortal(children, document.body);
}
