import { getCurrentUser } from "@/features/auth";
import { searchRecords } from "@/features/search";

// The command palette's record search (R4.8): `?q=` finds transactions, assets and vendors. The proxy skips
// /api, so the session is checked here.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const query = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 100);
  return Response.json(await searchRecords(user, query), { headers: { "cache-control": "private, no-store" } });
}
