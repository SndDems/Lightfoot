import type { Metadata } from "next";
import { AuthPage } from "@/components/AuthPage";

// Personal or account pages: keep them out of search results.
export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function RegisterPage(props: PageProps<"/register">) {
  return <AuthPage mode="register" searchParams={props.searchParams} />;
}
