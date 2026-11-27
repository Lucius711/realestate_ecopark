import type { Metadata } from "next";
import Shell from "@/components/Shell";
import AccountPage from "@/components/account/AccountPage";
import { getDistricts } from "@/lib/api";
import { pageLang } from "@/lib/href";
import { tp } from "@/lib/i18n-pages";

type P = { params: Promise<{ lang: string }> };
export const generateMetadata = async ({ params }: P): Promise<Metadata> => ({ title: tp(await pageLang(params)).meta.account, robots: { index: false, follow: false } });

export default async function Page({ params }: P) {
  const lang = await pageLang(params);
  const districts = await getDistricts();
  return (
    <Shell lang={lang}>
      <AccountPage districts={districts} />
    </Shell>
  );
}
