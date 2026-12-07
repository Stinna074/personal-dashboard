import { LoginForm } from "./login-form";

export default function LoginPage() {
  const name = process.env.USER_NAME ?? "Stijn";
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm">
        <div className="bg-brand grid size-16 place-items-center rounded-lg font-serif text-4xl italic">{name.charAt(0).toUpperCase()}</div>
        <h1 className="mt-6 text-5xl leading-none">
          {name}&apos;s <span className="italic">dashboard</span>
        </h1>
        <p className="label-caps mt-4 border-t-2 border-fg pt-3 text-muted">Locked · enter password</p>
        <LoginForm />
      </div>
    </main>
  );
}
