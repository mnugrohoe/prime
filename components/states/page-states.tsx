"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SearchXIcon, TriangleAlertIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStates } from "./states-provider";

// Loading, error and not-found states of the (app) pages (DESIGN.md §6: one icon, one sentence,
// the action that helps). The app files in app/[locale]/(app)/ only render these.

export function PageLoading() {
  const { messages } = useStates();
  return (
    <div role="status" aria-label={messages.loading} className="flex flex-col gap-6 p-4 md:px-6 md:pt-4 md:pb-8">
      <Skeleton className="h-6 w-40" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </div>
  );
}

export function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const { messages, homeHref } = useStates();
  useEffect(() => {
    // the digest matches the server log; the user never sees the raw error
    console.error(error);
  }, [error]);
  return (
    <StateMessage icon={<TriangleAlertIcon className="text-destructive" />} title={messages.errorTitle} body={messages.errorBody}>
      <Button onClick={() => retry()}>{messages.retry}</Button>
      <Button variant="secondary" render={<Link href={homeHref} />} nativeButton={false}>
        {messages.home}
      </Button>
    </StateMessage>
  );
}

export function PageNotFound() {
  const { messages, homeHref } = useStates();
  return (
    <StateMessage icon={<SearchXIcon className="text-muted-foreground" />} title={messages.notFoundTitle} body={messages.notFoundBody}>
      <Button render={<Link href={homeHref} />} nativeButton={false}>
        {messages.home}
      </Button>
    </StateMessage>
  );
}

function StateMessage({
  icon,
  title,
  body,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-4 p-4 text-center md:p-6">
      <span aria-hidden className="[&_svg]:size-6">
        {icon}
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
