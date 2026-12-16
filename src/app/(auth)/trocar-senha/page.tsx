"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, LogOut } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useAuth } from "@/features/auth/AuthProvider";
import { SENHA_MIN, validarSenha } from "@/features/auth/senha-provisoria";
import { APP_NAME } from "@/constants/brand";

/**
 * Troca obrigatória da senha provisória (16/12/2026). O AuthGuard traz para cá
 * quem entrou com a senha que o Super Admin definiu; daqui só se sai criando a
 * própria senha ou saindo da conta. A rota do servidor grava a senha e tira a
 * marca de provisória (app_metadata) no mesmo passo.
 */
export default function TrocarSenhaPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isLoading || success) return;
    if (!isAuthenticated) router.replace("/login");
    else if (user?.senhaProvisoria !== true) router.replace("/");
  }, [isLoading, isAuthenticated, user?.senhaProvisoria, success, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }
    const erroSenha = validarSenha(password);
    if (erroSenha) {
      setError(erroSenha);
      return;
    }

    setIsSubmitting(true);
    try {
      const client = getSupabaseClient();
      const { data } = client ? await client.auth.getSession() : { data: { session: null } };
      const token = data.session?.access_token;
      if (!client || !token) throw new Error("Sessão expirada. Entre de novo com a senha provisória.");

      const resposta = await fetch("/api/auth/trocar-senha-provisoria", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ senha: password })
      });
      const corpo = (await resposta.json().catch(() => null)) as { success?: boolean; message?: string } | null;
      if (!resposta.ok || !corpo?.success) {
        throw new Error(corpo?.message || "Não foi possível gravar a senha nova.");
      }

      setSuccess(true);
      // Gravar a senha pela service role encerra as sessões do usuário no Auth
      // (provado em 16/12/2026), então a sessão da provisória já não renova. Entra
      // de novo com a senha que a pessoa acabou de criar: a sessão nova vem sem a
      // marca. Recarregar a página evita que o estado antigo traga de volta para cá.
      const email = data.session?.user.email ?? user?.email ?? "";
      await client.auth.signOut({ scope: "local" }).catch(() => undefined);
      const { error: loginError } = email
        ? await client.auth.signInWithPassword({ email, password })
        : { error: new Error("sem e-mail") };
      window.location.replace(loginError ? "/login" : "/");
    } catch (currentError) {
      setError(currentError instanceof Error ? currentError.message : "Erro inesperado ao gravar a senha.");
      setIsSubmitting(false);
    }
  }

  const carregando = isLoading || !isAuthenticated || (user?.senhaProvisoria !== true && !success);

  return (
    <main className="grid min-h-screen bg-slate-950 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-12 text-white lg:flex">
        <div>
          <div className="mb-16 inline-flex items-center rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-blue-100">
            {APP_NAME}
          </div>
          <h1 className="max-w-2xl text-5xl font-bold tracking-tight">Crie a sua senha para começar.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
            A senha que você recebeu é provisória e só serve para este primeiro acesso.
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5">
          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-blue-600">Primeiro acesso</p>
            <h2 className="mt-3 text-3xl font-bold text-slate-950">Criar sua senha</h2>
            <p className="mt-2 text-sm text-slate-500">
              Você entrou com uma senha provisória. Antes de usar o sistema, crie a sua própria senha.
            </p>
          </div>

          {success ? (
            <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-4 text-center text-sm text-green-800">
              <p className="mb-2 font-semibold">Senha criada!</p>
              <p>Abrindo o sistema...</p>
            </div>
          ) : carregando ? (
            <div className="flex flex-col items-center justify-center space-y-3 py-8">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
              <p className="text-sm text-slate-500">Verificando sessão...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700" htmlFor="password">
                  Nova Senha
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <LockKeyhole className="h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full border-0 bg-transparent text-sm text-slate-900 outline-none"
                    placeholder={`Mínimo de ${SENHA_MIN} caracteres`}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700" htmlFor="confirmPassword">
                  Confirmar Nova Senha
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <LockKeyhole className="h-4 w-4 text-slate-400" />
                  <input
                    id="confirmPassword"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="w-full border-0 bg-transparent text-sm text-slate-900 outline-none"
                    placeholder="Repita a senha"
                  />
                </div>
              </div>

              {error ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
              >
                {isSubmitting ? "Salvando..." : "Salvar minha senha"}
              </button>

              <button
                type="button"
                onClick={async () => {
                  await logout().catch(() => undefined);
                  router.replace("/login");
                }}
                className="flex w-full items-center justify-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-700"
              >
                <LogOut className="h-4 w-4" />
                Sair
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
