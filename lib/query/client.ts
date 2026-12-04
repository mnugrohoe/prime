import {
  QueryClient,
  defaultShouldDehydrateQuery,
  environmentManager,
} from "@tanstack/react-query";

// TanStack Query setup (Q21): server screens prefetch, the client hydrates.
// Plain reads may be a few seconds old (Q P5 c); writes invalidate their keys.

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 10_000 },
      dehydrate: {
        // Also hand over queries that are still loading, so a server
        // prefetch can stream to the client without a second request.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === "pending",
      },
    },
  });
}

let browserClient: QueryClient | undefined;

/** One client per browser tab; a fresh one for each server render. */
export function getQueryClient(): QueryClient {
  if (environmentManager.isServer()) return makeQueryClient();
  return (browserClient ??= makeQueryClient());
}
