"use client";

import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";

export function UserMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();

  if (user === undefined) {
    return <span className="block h-9 w-10 animate-pulse rounded-full bg-sand sm:w-24" aria-hidden />;
  }

  if (!user) {
    return (
      <Link href="/login" className="btn-ghost px-3 py-2 sm:px-4">
        <UserRound className="size-4" aria-hidden />
        <span className="sr-only sm:not-sr-only">Sign in</span>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm text-ink-soft sm:inline">Hi, {user.first_name || user.email}</span>
      <button
        type="button"
        className="btn-ghost px-3 py-2"
        onClick={async () => {
          await logout();
          router.push("/");
          router.refresh();
        }}
      >
        <LogOut className="size-4" aria-hidden />
        <span className="sr-only sm:not-sr-only">Sign out</span>
      </button>
    </div>
  );
}
