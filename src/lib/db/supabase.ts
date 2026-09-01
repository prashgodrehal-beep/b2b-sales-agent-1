import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Browser/client-side client — safe to use in client components.
// Relies on RLS policies to restrict access; never use for privileged writes.
export function createBrowserSupabaseClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// Server-only client using the service role key — bypasses RLS.
// Only import this inside API routes / server components. Never expose
// SUPABASE_SERVICE_ROLE_KEY to the client bundle.
export function createServerSupabaseClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
