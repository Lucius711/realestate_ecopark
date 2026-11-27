"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { lh } from "@/lib/href";
import { useLang } from "@/lib/lang";

/** next/link that keeps the visitor in their language: "/can-ho" becomes "/en/can-ho" on the English site. */
export default function L({ href, ...rest }: ComponentProps<typeof Link>) {
  const lang = useLang();
  return <Link href={typeof href === "string" ? lh(lang, href) : href} {...rest} />;
}
