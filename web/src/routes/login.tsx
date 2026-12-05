import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { sessionQuery, useSignIn } from "@/lib/session.ts";
import { Wordmark } from "@/shell/logo.tsx";
import { Button, Callout, Field, FocusShell, Input } from "@kujoforall/paper-ui";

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
    // The kit's FocusShell: the mark, a way back, and the one task.
    <FocusShell
      brand={
        <Link to="/">
          <Wordmark />
        </Link>
      }
      exit={
        <Button asChild variant="ghost" size="sm">
          <Link to="/">Back to the front page</Link>
        </Button>
      }
    >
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
          <Button type="submit" variant="primary" className="mt-4 w-full" loading={signIn.isPending}>
            Sign in
          </Button>
        </form>
      ) : (
        <Callout tone="info" className="mt-8">
          Sign-in is not set up on this server yet.
        </Callout>
      )}
    </FocusShell>
  );
}
