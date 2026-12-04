"use client";

import { PageError } from "@/components/states";

export default function Error(props: { error: unknown; retry: () => void }) {
  return <PageError {...props} />;
}
