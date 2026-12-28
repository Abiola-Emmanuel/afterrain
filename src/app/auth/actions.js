"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function logOut() {
  const supabase = await createClient();
  // "local" logs out this device only.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("Log out error:", error.code, error.message);
  redirect("/login");
}
