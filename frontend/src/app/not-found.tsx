import { Compass } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <Compass className="size-12 text-moss" aria-hidden />
      <h1 className="mt-4 text-3xl font-semibold text-ink">This path doesn&apos;t lead anywhere</h1>
      <p className="mt-3 max-w-md text-ink-soft">
        The page or stay you were looking for isn&apos;t here. It may have been unpublished by our curators.
      </p>
      <Link href="/stays" className="btn-primary mt-6">
        Browse stays
      </Link>
    </div>
  );
}
