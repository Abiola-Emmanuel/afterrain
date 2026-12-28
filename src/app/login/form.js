"use client";

import { useActionState } from "react";
import { createClient } from "@/lib/supabase/client";

const TAKEN = "Couldn't create the account. Try logging in instead.";

function message(error) {
  switch (error.code) {
    case "invalid_credentials":
      return "Wrong email or password.";
    case "weak_password":
      return `That password is too weak. ${error.message}`;
    case "email_address_invalid":
      return "Check your email address.";
    case "validation_failed":
      return "Check your email address and password.";
    case "email_not_confirmed":
      return "This email address hasn't been confirmed.";
    case "user_already_exists":
    case "email_exists":
      return TAKEN;
    case "over_request_rate_limit":
      return "Too many tries. Wait a minute, then try again.";
    default:
      console.error("Auth error:", error.code, error.message);
      return "Something went wrong. Please try again.";
  }
}

export default function LoginForm({ next }) {
  // Runs in the browser, so Supabase counts each visitor's own address for rate limits.
  async function authenticate(_state, formData) {
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    if (!email || !password) {
      return { email, error: "Enter your email and password." };
    }

    const supabase = createClient();
    const signingUp = formData.get("intent") === "signup";
    const { data, error } = signingUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) return { email, error: message(error) };
    // No session means "Confirm email" is on again in Supabase.
    if (!data.session) return { email, error: TAKEN };

    // A full page load, so the server gets the new session cookie.
    window.location.replace(next);
    // Never resolves: the buttons stay disabled until the new page arrives.
    return new Promise(() => {});
  }

  const [state, action, pending] = useActionState(authenticate, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        Email
        <input
          className="rounded border p-3"
          type="email"
          name="email"
          autoComplete="email"
          defaultValue={state.email}
          required
        />
      </label>
      <label className="flex flex-col gap-1">
        Password
        <input
          className="rounded border p-3"
          type="password"
          name="password"
          autoComplete="current-password"
          required
        />
      </label>
      <p role="alert">{state.error}</p>
      <button className="rounded border p-3 font-semibold" name="intent" value="login" disabled={pending}>
        Log in
      </button>
      <button className="rounded border p-3" name="intent" value="signup" disabled={pending}>
        Sign up
      </button>
    </form>
  );
}
