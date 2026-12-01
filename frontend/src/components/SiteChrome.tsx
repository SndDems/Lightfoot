import { Leaf } from "lucide-react";
import Link from "next/link";
import { UserMenu } from "./UserMenu";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-forest" aria-label="Lightfoot home">
      <span className="grid size-9 place-items-center rounded-xl bg-forest text-cream">
        <Leaf className="size-5" aria-hidden />
      </span>
      <span className="font-display text-xl font-semibold tracking-tight">Lightfoot</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-sand/80 bg-cream/85 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-medium sm:gap-2" aria-label="Main">
          <Link href="/stays" className="rounded-full px-2.5 py-2 text-ink-soft hover:bg-sand/60 hover:text-ink sm:px-3">
            Stays
          </Link>
          <Link href="/methodology" className="hidden rounded-full px-3 py-2 text-ink-soft hover:bg-sand/60 hover:text-ink sm:inline">
            How we count
          </Link>
          <Link href="/trips" className="rounded-full px-2.5 py-2 text-ink-soft hover:bg-sand/60 hover:text-ink sm:px-3">
            My trips
          </Link>
          <span className="ml-1">
            <UserMenu />
          </span>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-sand bg-paper">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-sm text-ink-soft">
            Authentic, sustainable stays close to home, with the low-carbon journey built into every booking.
          </p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-ink">Travel</p>
          <Link href="/stays" className="block text-ink-soft hover:text-forest">
            Browse stays
          </Link>
          <Link href="/trips" className="block text-ink-soft hover:text-forest">
            My trips
          </Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-ink">About</p>
          <Link href="/methodology" className="block text-ink-soft hover:text-forest">
            How we count carbon
          </Link>
          <a href={process.env.ADMIN_URL ?? "http://127.0.0.1:8000/admin/"} className="block text-ink-soft hover:text-forest">
            Curator admin
          </a>
        </div>
      </div>
      <p className="container-page pb-8 text-xs text-ink-soft">
        Demo project: the stays and hosts are fictional and payments are simulated.
      </p>
    </footer>
  );
}
