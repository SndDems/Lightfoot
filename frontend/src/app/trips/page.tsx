import type { Metadata } from "next";
import { Suspense } from "react";
import { BlockSkeleton } from "@/components/Skeletons";
import { TripsView } from "@/components/TripsView";

// Personal or account pages: keep them out of search results.
export const metadata: Metadata = { title: "My trips", robots: { index: false } };

async function Trips({ searchParams }: { searchParams: PageProps<"/trips">["searchParams"] }) {
  const booked = (await searchParams).booked;
  return <TripsView highlight={typeof booked === "string" ? booked : undefined} />;
}

export default function TripsPage(props: PageProps<"/trips">) {
  return (
    <div className="container-page py-12">
      <p className="eyebrow">Your journeys</p>
      <h1 className="mt-2 mb-8 text-4xl font-semibold text-forest-deep">My trips</h1>
      <Suspense fallback={<BlockSkeleton className="h-48" />}>
        <Trips searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
