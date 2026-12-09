import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { toast } from "sonner";
import { authSchema } from "@/lib/crm-types";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Meu CRM" },
      { name: "description", content: "Acesse seu CRM pessoal com e-mail e senha." },
      { property: "og:title", content: "Entrar — Meu CRM" },
      { property: "og:description", content: "Acesse seu CRM pessoal com e-mail e senha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [hydrated, setHydrated] = useState(false);
  const [accountExists, setAccountExists] = useState(true);
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      if (data.user) { void navigate({ to: "/", replace: true }); return; }
      setHydrated(true);
    }).catch(() => { if (active) setHydrated(true); });
    return () => { active = false; };
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    setConfirmation(false);
    const parsed = authSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique e-mail e senha.");
      return;
    }
    setPending(true);
    try {
      if (accountExists) {
        const { error: authError } = await supabase.auth.signInWithPassword(parsed.data);
        if (authError) throw new Error(authError.code === "email_not_confirmed" ? "Confirme seu e-mail antes de entrar." : "Não foi possível entrar. Verifique e-mail e senha e tente novamente.");
        toast.success("Bem-vindo de volta!");
        await navigate({ to: "/", replace: true });
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          ...parsed.data, options: { emailRedirectTo: window.location.origin },
        });
        if (authError) throw new Error("Não foi possível criar a conta. Verifique os dados e tente novamente.");
        if (!data.session) {
          setConfirmation(true);
          toast.success("Confira seu e-mail para confirmar a conta.");
        } else {
          toast.success("Conta criada com sucesso!");
          await navigate({ to: "/", replace: true });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível acessar o CRM. Tente novamente.");
    } finally { setPending(false); }
  }

  async function handleForgotPassword() {
    if (pending) return;
    setError(null);
    setResetSent(false);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Digite seu e-mail acima para receber o link de recuperação.");
      return;
    }
    setPending(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (resetError) throw resetError;
      setResetSent(true);
      toast.success("Se o e-mail estiver cadastrado, o link de recuperação foi enviado.");
    } catch {
      setError("Não foi possível enviar o link agora. Tente novamente em instantes.");
    } finally {
      setPending(false);
    }
  }

  if (!hydrated) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--gold-soft),var(--background)_55%)] px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-gold/40 border-t-4 border-t-primary bg-card p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Lock className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Meu CRM</h1>
            <p className="text-sm text-muted-foreground">
              {accountExists ? "Entre com sua conta" : "Crie sua conta pessoal"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="auth-email" className="mb-1 block text-sm font-medium text-foreground">
              E-mail
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-sm font-medium text-foreground">
              Senha
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={accountExists ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={accountExists ? "Sua senha" : "Mínimo de 6 caracteres"}
                className="min-h-11 w-full rounded-xl border border-input bg-background py-2.5 pr-12 pl-3.5 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                aria-pressed={showPassword}
                className="absolute top-1/2 right-1 inline-flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
            {accountExists && (
              <button
                type="button"
                disabled={pending}
                onClick={() => void handleForgotPassword()}
                className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Esqueci minha senha
              </button>
            )}
            {resetSent && (
              <p role="status" className="text-sm text-muted-foreground">
                Se o e-mail estiver cadastrado, você recebe um link para criar uma nova senha.
              </p>
            )}
          </div>

          {confirmation && (
            <p role="status" className="text-sm text-muted-foreground">Confira seu e-mail e confirme sua conta antes de entrar.</p>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button
              variant="ghost"
            type="submit"
            disabled={pending}
            className="min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95"
          >
            {pending ? "Aguarde…" : accountExists ? "Entrar" : "Criar minha conta"}
          </Button>
        </form>
        <Button type="button" variant="link" disabled={pending} className="mt-2 min-h-11 w-full underline underline-offset-4" onClick={() => {
          setAccountExists((current) => !current);
          setError(null);
          setConfirmation(false);
        }}>
          {accountExists ? "Criar minha conta" : "Já tenho conta — Entrar"}
        </Button>
      </div>
    </main>
  );
}