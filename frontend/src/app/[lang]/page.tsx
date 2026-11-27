import HomePage from "@/components/home/HomePage";
import { pageLang } from "@/lib/href";

export const revalidate = 60;

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  return <HomePage lang={await pageLang(params)} />;
}
