import { cn } from "cn";

/**
 * A Home card, on the phone and the computer alike (audit 009 #2): the section's title and See all inside
 * its top, the content under a divider. `scroll` (the computer's list cards) keeps the header put and
 * scrolls the body when it is longer than the card; on a phone the page itself scrolls.
 */
export function Tile({
  labelledBy,
  header,
  className,
  bodyClassName,
  scroll = false,
  children,
}: {
  labelledBy: string;
  header: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  /** On for a list in a fixed-height grid cell: the body scrolls inside the card. */
  scroll?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={labelledBy} className={cn("flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-card", className)}>
      <div className="border-b px-4 py-3">{header}</div>
      {scroll ? (
        // focusable so the list can be scrolled with the keyboard
        <div
          role="region"
          aria-labelledby={labelledBy}
          tabIndex={0}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            bodyClassName,
          )}
        >
          {children}
        </div>
      ) : (
        <div className={cn("min-h-0 flex-1 p-4", bodyClassName)}>{children}</div>
      )}
    </section>
  );
}
