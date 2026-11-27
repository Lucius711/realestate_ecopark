import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/auth/AuthShell";
import RegisterForm from "@/components/auth/RegisterForm";
import { pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";

type P = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => ({ title: tp(await pageLang(params)).meta.register, robots: { index: false, follow: false } });

export default async function RegisterPage({ params }: P) {
  return (
    <AuthShell image="/images/sunset-road.webp" lang={await pageLang(params)}>
      <Suspense>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
