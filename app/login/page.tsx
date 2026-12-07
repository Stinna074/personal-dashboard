import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm card-shadow rounded-2xl border border-line bg-card p-8">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Enter your password to continue.</p>
        <LoginForm />
      </div>
    </main>
  );
}
