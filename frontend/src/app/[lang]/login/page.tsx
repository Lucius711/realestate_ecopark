import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";
import { pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";

type P = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => ({ title: tp(await pageLang(params)).meta.login, robots: { index: false, follow: false } });

export default async function LoginPage({ params }: P) {
  return (
    <AuthShell lang={await pageLang(params)}>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
