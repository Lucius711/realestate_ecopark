"use client";

import { Icon } from "./Icons";
import { useFavorites } from "@/lib/auth";
import { tp } from "@/lib/i18n-pages";
import { useLang } from "@/lib/lang";

/** ♡ Lưu — toggles a saved listing; signed-out visitors are sent to /login and come back here. */
export default function FavoriteButton({ code, withLabel = false, className = "" }: { code: string; withLabel?: boolean; className?: string }) {
  const { favs, toggleFav } = useFavorites();
  const saved = favs.has(code);
  const t = tp(useLang()).fav;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault(); // cards are links; don't navigate
        e.stopPropagation();
        toggleFav(code);
      }}
      aria-pressed={saved}
      aria-label={saved ? t.unsave : t.save}
      title={saved ? t.unsaveShort : t.saveShort}
      className={className}
    >
      <Icon name="heart" size={withLabel ? 15 : 16} className={saved ? "fill-price text-price" : ""} />
      {withLabel && (saved ? t.saved : t.label)}
    </button>
  );
}
