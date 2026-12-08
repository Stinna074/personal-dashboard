"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="mt-6 space-y-3">
      <input
        type="password"
        name="password"
        autoFocus
        required
        placeholder="Password"
        className="w-full rounded-full border border-line bg-card px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus:border-accent"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <button
        disabled={pending}
        className="bg-brand w-full rounded-full px-4 py-2.5 font-medium disabled:opacity-60"
      >
        {pending ? "Checking…" : "Open"}
      </button>
    </form>
  );
}
