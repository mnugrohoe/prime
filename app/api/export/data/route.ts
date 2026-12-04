import { getCurrentUser } from "@/features/auth";
import { canAccess } from "@/lib/roles";
import { exportSettingsData } from "@/features/settings";

// Admin download of the non-secret Supabase data (10: 3.1 #12). The proxy skips /api, so the role is checked here.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  if (!canAccess(user.role, "admin")) return new Response(null, { status: 403 });
  return exportSettingsData();
}
