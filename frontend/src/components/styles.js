// Shared class strings for the redesigned pages, so buttons and fields stay identical.
const ring = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const button = `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[14px] leading-5 transition disabled:cursor-not-allowed disabled:opacity-40 ${ring}`;
export const focusRing = ring;
export const primaryButton = `${button} bg-primary text-primary-foreground enabled:hover:opacity-85 [a&]:hover:opacity-85`;
export const secondaryButton = `${button} bg-muted enabled:hover:bg-border [a&]:hover:bg-border`;
export const outlineButton = `${button} border border-border enabled:hover:bg-card [a&]:hover:bg-card`;
export const iconButton = `inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition hover:bg-muted disabled:opacity-40 ${ring}`;
export const field = "block min-h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-[14px] text-foreground outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60";
export const panel = "min-w-0 rounded-xl bg-card p-5 sm:p-6";
export const page = "mx-auto w-full max-w-[1680px] px-4 pb-10 sm:px-[30px]";
// A text input that sits among the FilterSelects in a FilterBar.
export const filterInput = "h-10 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-[13px] outline-none placeholder:text-foreground focus:ring-1 focus:ring-ring focus:placeholder:text-muted-foreground";
