import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "./env";

// Server-only client with the service role key. Supabase tables have row
// security on without policies, so only this client can read them.
// Generated database types are added with the first tables (step F4).

let client: SupabaseClient | undefined;

export function supabase(): SupabaseClient {
  if (!client) {
    const env = serverEnv("supabase");
    client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
