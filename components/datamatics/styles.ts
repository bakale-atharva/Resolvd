/** Class recipes shared by every screen. See DESIGN.md. */

export const GUTTER = "px-3 @3xl/main:px-6";

export const INPUT =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-popover px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30";
export const TEXTAREA = `${INPUT} h-auto min-h-24 py-2 leading-6`;
export const SELECT = `${INPUT} cursor-pointer pr-8 [&>option]:bg-popover [&>option]:text-popover-foreground`;

export const TABLE = "mb-12 flex flex-col";
export const TABLE_HEAD =
  "data h-9 items-center border-b border-rule px-3 text-[11px] tracking-[0.14em] text-muted-foreground uppercase @3xl/main:px-6";
export const TABLE_ROW =
  "group relative items-center border-b border-border px-3 hover:bg-tile has-[[data-row]:focus-visible]:bg-foreground has-[[data-row]:focus-visible]:text-background @3xl/main:px-6";
/** Secondary text inside a row that must invert with it. */
export const ROW_MUTED =
  "text-muted-foreground group-has-[[data-row]:focus-visible]:text-background";
/** Stretches a row's own link or button across it; the row shows the focus. */
export const ROW_ACTION =
  "text-left outline-none focus-visible:outline-none after:absolute after:inset-0";

export const ERROR_TEXT = "text-[13px] leading-5 text-destructive";
export const HELP_TEXT = "text-[13px] leading-5 text-muted-foreground";
