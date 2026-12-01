import { Suspense } from "react";
import { AuthForm } from "./AuthForm";
import { BlockSkeleton } from "./Skeletons";
import { StayArt } from "./StayArt";

async function FormWithNext({ mode, searchParams }: { mode: "login" | "register"; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = (await searchParams).next;
  return <AuthForm mode={mode} next={typeof next === "string" ? next : undefined} />;
}

export function AuthPage({
  mode,
  searchParams,
}: {
  mode: "login" | "register";
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const isLogin = mode === "login";
  return (
    <div className="container-page grid items-center gap-10 py-12 md:grid-cols-2 lg:py-20">
      <div className="hidden overflow-hidden rounded-[2rem] shadow-card md:block">
        <StayArt
          slug={isLogin ? "welcome-back-river" : "welcome-meadow"}
          stayType={isLogin ? "mill" : "yurt"}
          landscape={isLogin ? "river" : "countryside"}
          label=""
          className="aspect-[4/5] w-full"
        />
      </div>
      <div className="mx-auto w-full max-w-md">
        <p className="eyebrow">{isLogin ? "Welcome back" : "Join Lightfoot"}</p>
        <h1 className="mt-2 text-4xl font-semibold text-forest-deep">
          {isLogin ? "Sign in to your trips" : "Travel further by going less far"}
        </h1>
        <p className="mt-3 mb-8 text-ink-soft">
          {isLogin
            ? "Book stays with the journey included, and keep track of the carbon you've saved."
            : "Create an account to book stays and their low-carbon journeys in one go."}
        </p>
        <Suspense fallback={<BlockSkeleton className="h-72" />}>
          <FormWithNext mode={mode} searchParams={searchParams} />
        </Suspense>
        {isLogin && process.env.NODE_ENV !== "production" ? (
          <p className="mt-8 rounded-2xl bg-mint/60 p-4 text-xs text-ink-soft">
            Trying the demo? Run <code className="font-mono">python manage.py seed</code> in the backend and sign in
            as <strong>demo@lightfoot.test</strong> with the password <strong>walk-lightly-2026</strong>.
          </p>
        ) : null}
      </div>
    </div>
  );
}
