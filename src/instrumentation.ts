export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { pullDatabase } = await import("@/lib/supabase/store");
  const { adoptDatabase } = await import("@/lib/db");
  const remote = await pullDatabase();
  if (remote) adoptDatabase(remote);
  else if (remote === null) {
    const { readDb } = await import("@/lib/db");
    const { pushDatabase } = await import("@/lib/supabase/store");
    await pushDatabase(readDb());
  }
}
