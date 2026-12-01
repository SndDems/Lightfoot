import type { Metadata } from "next";
import { AuthPage } from "@/components/AuthPage";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage(props: PageProps<"/register">) {
  return <AuthPage mode="register" searchParams={props.searchParams} />;
}
