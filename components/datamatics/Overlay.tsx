"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const FRAMES = {
  dialog:
    "top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 data-starting-style:opacity-60",
  right:
    "inset-y-0 right-0 w-full max-w-[480px] data-starting-style:translate-x-2 data-starting-style:opacity-60",
  left: "inset-y-0 left-0 w-[min(280px,85vw)] data-starting-style:-translate-x-2 data-starting-style:opacity-60",
};

/** Dialogs and side sheets: popover fill, a hairline frame, no shadow. */
export function Overlay({
  open,
  onOpenChange,
  title,
  description,
  hideHeader = false,
  frame = "dialog",
  footer,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  hideHeader?: boolean;
  frame?: keyof typeof FRAMES;
  footer?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/60 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          className={cn(
            "fixed z-50 flex flex-col bg-popover text-popover-foreground ring-1 ring-rule outline-none transition-[opacity,translate] duration-200 ease-out-expo data-ending-style:opacity-0",
            FRAMES[frame],
            className,
          )}
        >
          {hideHeader ? (
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
          ) : (
            <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
              <div className="min-w-0">
                <Dialog.Title className="text-[17px] leading-6 font-semibold tracking-[-0.02em] break-words">
                  {title}
                </Dialog.Title>
                {description && (
                  <Dialog.Description
                    render={<div />}
                    className="mt-1 text-sm leading-6 break-words text-muted-foreground"
                  >
                    {description}
                  </Dialog.Description>
                )}
              </div>
              <Dialog.Close
                aria-label="Close"
                className="grid size-9 shrink-0 place-items-center text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </Dialog.Close>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">
              {footer}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
