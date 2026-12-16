"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { autreLangue } from "@/lib/i18n";
import { useLang } from "@/lib/use-lang";

// Choix de la langue dans l'en-tête, au style des étiquettes mono en capitales : « FR / EN ».
// La langue affichée est en noir, l'autre mène à la même page dans cette langue.
export function LangSwitch() {
  const lang = useLang();
  const autre = autreLangue(usePathname() ?? "/");
  // la langue du document suit la page (navigation sans rechargement entre /… et /en/…)
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const cls = "transition-colors";
  return (
    <span className="shrink-0 self-center font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-muted-foreground">
      {lang === "fr" ? (
        <span aria-current="true" className="text-foreground">fr</span>
      ) : (
        <Link href={autre} hrefLang="fr" lang="fr" aria-label="Version française" className={`${cls} hover:text-foreground`}>fr</Link>
      )}
      <span aria-hidden> / </span>
      {lang === "en" ? (
        <span aria-current="true" className="text-foreground">en</span>
      ) : (
        <Link href={autre} hrefLang="en" lang="en" aria-label="English version" className={`${cls} hover:text-foreground`}>en</Link>
      )}
    </span>
  );
}
