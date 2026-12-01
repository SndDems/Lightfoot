import type { Metadata } from "next";
import { AuthPage } from "@/components/AuthPage";

// Personal or account pages: keep them out of search results.
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage(props: PageProps<"/login">) {
  return <AuthPage mode="login" searchParams={props.searchParams} />;
}
