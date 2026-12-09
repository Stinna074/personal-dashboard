import { LoginForm } from "./login-form";
import { cfg, ensureConfig } from "@/lib/config";

export default async function LoginPage() {
  await ensureConfig();
  const name = cfg("USER_NAME")?.trim() ?? "";
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="glass card-shadow w-full max-w-sm rounded-3xl p-8">
        <div className="bg-brand grid size-12 place-items-center rounded-xl">
          <span className="display text-2xl">{(name || "D").charAt(0).toUpperCase()}</span>
        </div>
        <h1 className="mt-5 text-3xl">{name ? <>{name}&apos;s dashboard</> : "Your dashboard"}</h1>
        <p className="mt-1 text-sm text-muted">Enter your password to open it.</p>
        <LoginForm />
      </div>
    </main>
  );
}
