import { CheckIcon } from "lucide-react";
import { cn } from "cn";

// ReUI timeline (free, MIT), adapted to Prime (owner 2026-12-07: ReUI where it does more than shadcn,
// which has no timeline). A vertical list of steps, each with a marker on a line: done is a filled
// teal circle with a check, started a teal ring, to do a muted ring; the line is teal up to the last
// done step. Purged: the horizontal orientation, the active-step index and its context (each step
// carries its own status here), date, header and title parts. Plain markup, so a Server Component
// can use it. The marker is decoration: the step's text must name its status too.

export type TimelineStatus = "done" | "started" | "todo";

function Timeline({ className, ...props }: React.ComponentProps<"ol">) {
  return <ol data-slot="timeline" className={cn("flex flex-col", className)} {...props} />;
}

function TimelineItem({ status, className, children, ...props }: React.ComponentProps<"li"> & { status: TimelineStatus }) {
  return (
    <li
      data-slot="timeline-item"
      data-status={status}
      className={cn("group/timeline-item relative flex flex-col gap-1.5 ps-8 not-last:pb-5", className)}
      {...props}
    >
      {/* the line to the next step: teal when this step is done */}
      <span
        aria-hidden
        className="absolute start-2.75 top-6 bottom-0.5 w-0.5 rounded-full bg-border group-last/timeline-item:hidden group-data-[status=done]/timeline-item:bg-primary"
      />
      <span
        aria-hidden
        className={cn(
          "absolute start-0.5 top-0.5 flex size-5 items-center justify-center rounded-full border-2 [&_svg]:size-3",
          status === "done" && "border-primary bg-primary text-primary-foreground",
          status === "started" && "border-primary bg-background",
          status === "todo" && "border-border bg-background",
        )}
      >
        {status === "done" && <CheckIcon strokeWidth={3} />}
        {status === "started" && <span className="size-2 rounded-full bg-primary" />}
      </span>
      {children}
    </li>
  );
}

export { Timeline, TimelineItem };
