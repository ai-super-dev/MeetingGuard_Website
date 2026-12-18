"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { BareFrame } from "@/components/agenda/Frame";
import { Button, Field, inputClass, Spinner } from "@/components/agenda/ui";
import { GoogleIcon, MicrosoftIcon } from "@/components/icons/brand";
import { APPLE_SIGN_IN, LIVE, MSAL_CLIENT_ID } from "@/lib/agenda/config";
import { useF } from "@/lib/agenda/featuresI18n";
import { useA } from "@/lib/agenda/i18n";
import { AuthError, prepareSignIn, sendPasswordReset, signInWithApple, signInWithGoogle, signInWithMicrosoft, signInWithPassword, SIGNED_UP_KEY, signUpWithPassword, takeDeletedNotice, useAgenda } from "@/lib/agenda/store";
import { isEmail } from "@/lib/agenda/validation";
import { useHref, useLang, useT } from "@/lib/language";

type Errors = { email?: string; password?: string; form?: string };
type Mode = "signIn" | "create" | "reset" | "resetSent";

/** Firebase refuses passwords shorter than this. */
const PASSWORD_MIN = 6;
type Provider = "google" | "microsoft" | "apple";

/** Shown once the Azure app registration's client id is set (the preview always offers it). */
const MICROSOFT_SIGN_IN = !LIVE || !!MSAL_CLIENT_ID;
const SIGN_IN: Record<Provider, (lang: Parameters<typeof signInWithGoogle>[0]) => Promise<void>> = {
  google: signInWithGoogle,
  microsoft: signInWithMicrosoft,
  apple: signInWithApple,
};

const providerButton =
  "flex h-11 w-full items-center justify-center gap-3 rounded-lg border border-white/15 bg-white/[0.03] text-[0.92rem] font-medium transition-colors hover:border-white/30 disabled:opacity-60";

export function SignInPage() {
  const href = useHref();
  return (
    <BareFrame logoHref={href("/")}>
      <SignIn />
    </BareFrame>
  );
}

function SignIn() {
  const a = useA();
  const f = useF();
  const t = useT();
  const lang = useLang();
  const href = useHref();
  const router = useRouter();
  const s = useAgenda();
  // ?create=1 (the "Create account" links) opens the form for a new account
  const [mode, setMode] = useState<Mode>(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("create") ? "create" : "signIn"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<"" | Provider | "password" | "reset" | "create">("");
  const [deleted] = useState(takeDeletedNotice);

  // already signed in: straight to the agenda
  useEffect(() => {
    if (s.ready && s.user) router.replace(href("/app"));
  }, [s.ready, s.user, router, href]);

  // the sign-in code and its helper frame are fetched now, so a click opens the window at once
  useEffect(() => {
    prepareSignIn();
  }, []);

  if (!s.ready || s.user) return <Spinner label={a.loading} />;

  const switchMode = (next: typeof mode) => {
    setMode(next);
    setErrors({});
  };

  const fail = (err: unknown) => {
    setBusy("");
    const code = err instanceof AuthError ? err.code : navigator.onLine ? "generic" : "network";
    // closing the sign-in window isn't an error
    if (code !== "cancelled") setErrors({ form: a.signIn.errors[code] });
  };

  // the sign-in window opens straight from the click, before anything is awaited
  const withProvider = async (provider: Provider) => {
    setErrors({});
    setBusy(provider);
    try {
      await SIGN_IN[provider](lang);
      // signed in: the agenda opens; refused: the buttons are free again under the message
      setBusy("");
    } catch (err) {
      fail(err);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (!isEmail(email.trim())) found.email = a.signIn.errors.email;
    if (mode === "signIn" && !password) found.password = a.signIn.errors.password;
    if (mode === "create" && password.length < PASSWORD_MIN) found.password = password ? a.signIn.errors.weakPassword : a.signIn.errors.password;
    setErrors(found);
    if (Object.keys(found).length) return;
    if (mode === "reset") {
      setBusy("reset");
      try {
        await sendPasswordReset(email.trim());
        setBusy("");
        setMode("resetSent");
      } catch (err) {
        fail(err);
      }
      return;
    }
    if (mode === "create") {
      setBusy("create");
      try {
        await signUpWithPassword(name.trim(), email.trim(), password, lang);
        try {
          sessionStorage.setItem(SIGNED_UP_KEY, email.trim());
        } catch {}
        setBusy("");
      } catch (err) {
        fail(err);
      }
      return;
    }
    setBusy("password");
    try {
      await signInWithPassword(email.trim(), password, lang);
      setBusy("");
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="w-full max-w-[400px]">
      <div className="surface rounded-2xl p-6 sm:p-8">
        {mode === "signIn" || mode === "create" ? (
          <>
            <h1 className="text-[1.45rem] leading-tight font-semibold tracking-[-0.02em]" data-auth-mode={mode}>
              {mode === "create" ? f.signUp.create : a.signIn.title}
            </h1>
            <p className="mt-2 text-[0.9rem] leading-relaxed text-white/60">{mode === "create" ? f.signUp.createLead : a.signIn.lead}</p>
            {deleted && (
              <p role="status" className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[0.85rem] text-white/75">
                {a.signIn.deleted}
              </p>
            )}

            <button type="button" onClick={() => withProvider("google")} disabled={!!busy} aria-busy={busy === "google" || undefined} className={`mt-6 ${providerButton}`}>
              <GoogleIcon className="h-[18px] w-[18px]" />
              {a.signIn.google}
            </button>
            {MICROSOFT_SIGN_IN && (
              <button type="button" onClick={() => withProvider("microsoft")} disabled={!!busy} aria-busy={busy === "microsoft" || undefined} className={`mt-2 ${providerButton}`}>
                <MicrosoftIcon className="h-[17px] w-[17px]" />
                {a.signIn.microsoft}
              </button>
            )}
            {APPLE_SIGN_IN && (
              <button type="button" onClick={() => withProvider("apple")} disabled={!!busy} aria-busy={busy === "apple" || undefined} className={`mt-2 ${providerButton}`}>
                {a.signIn.apple}
              </button>
            )}
            {errors.form && (
              <p role="alert" className="mt-3 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-[0.85rem]">
                {errors.form}
              </p>
            )}

            <div className="my-5 flex items-center gap-3 text-[0.75rem] text-white/40" aria-hidden>
              <span className="h-px flex-1 bg-white/10" />
              {a.signIn.or}
              <span className="h-px flex-1 bg-white/10" />
            </div>
          </>
        ) : (
          <>
            <h1 className="text-[1.3rem] leading-tight font-semibold">{a.signIn.resetTitle}</h1>
            <p className="mt-2 mb-5 text-[0.9rem] text-white/60">{mode === "resetSent" ? a.signIn.resetSent(email.trim()) : a.signIn.resetLead}</p>
          </>
        )}

        {mode !== "resetSent" && (
          <form onSubmit={submit} noValidate className="space-y-4">
            {mode === "create" && (
              <Field label={f.signUp.name}>
                {(p) => <input {...p} type="text" autoComplete="name" maxLength={100} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} data-signup-name />}
              </Field>
            )}
            <Field label={a.signIn.email} error={errors.email}>
              {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            {(mode === "signIn" || mode === "create") && (
              <Field label={a.signIn.password} error={errors.password} hint={mode === "create" ? f.signUp.passwordHint : undefined}>
                {(p) => (
                  <div className="relative">
                    <input
                      {...p}
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "create" ? "new-password" : "current-password"}
                      className={`${inputClass} pr-11`}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? a.signIn.hide : a.signIn.show}
                      aria-pressed={showPassword}
                      className="absolute top-1/2 right-1 grid h-8 w-9 -translate-y-1/2 place-items-center text-white/50 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                )}
              </Field>
            )}
            <Button variant="primary" type="submit" className="h-11 w-full" busy={busy === "password" || busy === "reset" || busy === "create"} disabled={!!busy} data-auth-submit>
              {mode === "signIn" ? a.signIn.submit : mode === "create" ? f.signUp.submit : a.signIn.resetSend}
            </Button>
          </form>
        )}

        <div className="mt-4 text-center text-[0.84rem]">
          {mode === "signIn" ? (
            <button type="button" onClick={() => switchMode("reset")} className="text-white/65 hover:text-white hover:underline">
              {a.signIn.forgot}
            </button>
          ) : mode === "create" ? null : (
            <button type="button" onClick={() => switchMode("signIn")} className="text-white/65 hover:text-white hover:underline">
              {a.signIn.back}
            </button>
          )}
        </div>
      </div>

      {(mode === "signIn" || mode === "create") && (
        <p className="mt-6 text-center text-[0.85rem] text-white/60">
          {mode === "signIn" ? f.signUp.noAccount : f.signUp.haveAccount}{" "}
          <button type="button" onClick={() => switchMode(mode === "signIn" ? "create" : "signIn")} className="font-medium text-white hover:underline" data-auth-switch>
            {mode === "signIn" ? f.signUp.createInstead : f.signUp.signInInstead}
          </button>
        </p>
      )}
      <p className="mt-3 text-center text-[0.75rem] text-white/40">
        {a.signIn.agree}{" "}
        <Link href={href("/terms-of-service")} className="underline hover:text-white/70">
          {t.pages.terms.toLowerCase()}
        </Link>{" "}
        {a.signIn.and}{" "}
        <Link href={href("/privacy-policy")} className="underline hover:text-white/70">
          {t.pages.privacy.toLowerCase()}
        </Link>
        .
      </p>
    </div>
  );
}
