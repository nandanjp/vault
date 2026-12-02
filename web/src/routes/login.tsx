import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { sessionQuery, useSignIn } from "@/lib/session.ts";
import { Logo } from "@/shell/logo.tsx";
import { Button } from "@/ui/button.tsx";
import { Field, Input } from "@/ui/input.tsx";

// Only a path on this site: `next` comes from the URL, and an absolute one
// would turn the login page into a redirect to anywhere.
const localPath = z.string().regex(/^\/(?![/\\])/).catch("/library");

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ next: localPath.default("/library") }),
  beforeLoad: async ({ context, search }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (session.owner) throw redirect({ href: search.next });
  },
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const router = useRouter();
  const { data: session } = useSuspenseQuery(sessionQuery);
  const signIn = useSignIn();
  const [password, setPassword] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate(password, { onSuccess: () => router.history.push(next) });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xs flex-col justify-center px-6 py-16">
      <Logo className="mb-5 size-9" />
      <h1 className="text-h1 text-ink">Sign in</h1>
      <p className="mt-1 text-sm text-ink-secondary">The library is private. The photos on the front page are not.</p>

      {session.loginEnabled ? (
        <form onSubmit={submit} className="mt-8">
          <Field label="Password" htmlFor="password" error={signIn.error?.message}>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={signIn.isError}
            />
          </Field>
          <Button type="submit" variant="primary" className="mt-4 w-full" disabled={signIn.isPending}>
            {signIn.isPending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      ) : (
        <p className="mt-8 rounded-surface bg-surface-sunken p-3 text-sm text-ink-secondary">
          Sign-in is not set up on this server yet.
        </p>
      )}

      <Link to="/" className="mt-8 text-sm text-ink-tertiary hover:text-ink-secondary">
        ← Back to the front page
      </Link>
    </main>
  );
}
