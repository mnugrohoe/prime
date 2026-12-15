import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { cn } from "cn";

/** The phone's way back, at the top left of every second-level page (antislop audit 012 #6). */
export function BackLink({ href, label, className }: { href: string; label: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "-ml-2 flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <ArrowLeftIcon className="size-4" aria-hidden /> {label}
    </Link>
  );
}
