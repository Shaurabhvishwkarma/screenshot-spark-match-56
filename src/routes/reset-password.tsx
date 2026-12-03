import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AuraMark } from "@/components/aura/aura-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password · AURA AI" },
      { name: "description", content: "Set a new password for your AURA AI account." },
      { property: "og:title", content: "Choose a new password · AURA AI" },
      { property: "og:description", content: "Set a new password for your AURA AI account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (fromLink && s.session) setReady(true);
      setChecked(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message);
    else navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="aura-backdrop flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2">
          <AuraMark className="size-9" />
          <span className="font-display text-xl font-semibold tracking-tight">AURA AI</span>
        </div>
        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <h1 className="font-display text-xl font-semibold">Choose a new password</h1>
          {ready ? (
            <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="password">New password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Saving…" : "Save password"}
              </Button>
            </form>
          ) : (
            <div className="mt-4 space-y-4 text-sm text-muted-foreground">
              <p>{checked ? "This reset link is no longer valid. Ask for a new one from the sign-in page." : "Checking your link…"}</p>
              {checked && (
                <Button asChild variant="secondary">
                  <Link to="/auth">Back to sign in</Link>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
