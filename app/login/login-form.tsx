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
        className="w-full rounded-lg border border-line bg-bg px-3 py-2 outline-none focus:border-accent"
      />
      {error && <p className="text-sm text-danger">{error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-accent px-3 py-2 font-medium text-white disabled:opacity-60 dark:text-bg"
      >
        {pending ? "Checking…" : "Unlock"}
      </button>
    </form>
  );
}
