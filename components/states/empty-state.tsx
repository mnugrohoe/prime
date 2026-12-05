import type { ReactNode } from "react";

// The empty state of a list (DESIGN.md §6): centered in the list's container, one icon, one caption,
// and the action that fills the list when there is one. Works in server and client components.

export function EmptyState({ icon, caption, action }: { icon: ReactNode; caption: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border px-4 py-10 text-center">
      <span aria-hidden className="text-muted-foreground [&_svg]:size-6">
        {icon}
      </span>
      <p className="max-w-sm text-sm text-muted-foreground">{caption}</p>
      {action && <div className="flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
