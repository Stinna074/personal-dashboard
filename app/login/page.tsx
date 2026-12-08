import { LoginForm } from "./login-form";

export default function LoginPage() {
  const name = process.env.USER_NAME ?? "Stijn";
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="glass card-shadow w-full max-w-sm rounded-3xl p-8">
        <div className="bg-brand grid size-12 place-items-center rounded-xl">
          <span className="accent-serif text-2xl">{name.charAt(0).toUpperCase()}</span>
        </div>
        <h1 className="mt-5 text-3xl">
          {name}&apos;s <span className="accent-serif">dashboard</span>
        </h1>
        <p className="mt-1 text-sm text-muted">Enter your password to unlock.</p>
        <LoginForm />
      </div>
    </main>
  );
}
