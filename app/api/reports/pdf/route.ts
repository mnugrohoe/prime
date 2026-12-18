import { getCurrentUser } from "@/features/auth";
import { reportPdfResponse } from "@/features/reports";

// The PDF of the selected report (R4.6). The proxy skips /api, so the session is checked here.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  return reportPdfResponse(user, new URL(request.url).searchParams);
}
