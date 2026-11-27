"use client";

import { useState, type InputHTMLAttributes } from "react";
import { inputCls } from "./AuthShell";
import { tp } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";

/** Password field with a "Hiện / Ẩn" toggle. */
export default function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const t = tp(useLang()).auth;
  return (
    <span className="relative">
      <input {...props} type={show ? "text" : "password"} className={`${inputCls} pr-16`} />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-3 text-[12px] font-semibold text-gold" aria-pressed={show} aria-label={show ? t.hidePw : t.showPw}>
        {show ? t.hide : t.show}
      </button>
    </span>
  );
}
