"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, readErrors } from "@/lib/client";
import type { User } from "@/lib/types";
import { useAuth } from "./AuthProvider";

/** Only allow same-site relative redirects after sign-in. */
function safeNext(next: string | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/trips";
}

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [errors, setErrors] = useState<ReturnType<typeof readErrors> | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const destination = safeNext(next);
  const isLogin = mode === "login";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrors(null);
    try {
      const { user } = await api<{ user: User }>(isLogin ? "auth/login" : "auth/register", {
        method: "POST",
        body: Object.fromEntries(form),
      });
      setUser(user);
      router.push(destination);
      router.refresh();
    } catch (error) {
      setErrors(readErrors(error));
      setSubmitting(false);
    }
  }

  const fieldError = (name: string) =>
    errors?.fields[name] ? (
      <p id={`${name}-error`} className="mt-1.5 text-sm text-clay-deep">
        {errors.fields[name]}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {errors?.general ? (
        <p role="alert" className="rounded-xl bg-clay/10 p-3 text-sm text-clay-deep">
          {errors.general}
        </p>
      ) : null}

      {!isLogin ? (
        <div>
          <label htmlFor="first_name" className="field-label">
            First name
          </label>
          <input id="first_name" name="first_name" autoComplete="given-name" required className="field" aria-describedby="first_name-error" />
          {fieldError("first_name")}
        </div>
      ) : null}

      <div>
        <label htmlFor="email" className="field-label">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" aria-describedby="email-error" />
        {fieldError("email")}
      </div>

      <div>
        <label htmlFor="password" className="field-label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          required
          minLength={isLogin ? undefined : 8}
          className="field"
          aria-describedby="password-error"
        />
        {fieldError("password")}
        {!isLogin && !errors?.fields.password ? (
          <p className="mt-1.5 text-xs text-ink-soft">At least 8 characters, and not too common.</p>
        ) : null}
      </div>

      <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
        {submitting ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
        {isLogin ? "Sign in" : "Create account"}
      </button>

      <p className="text-center text-sm text-ink-soft">
        {isLogin ? "New to Lightfoot? " : "Already have an account? "}
        <Link
          href={`${isLogin ? "/register" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-semibold text-forest underline-offset-4 hover:underline"
        >
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
