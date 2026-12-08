"use client";

import { useEffect, useState, type ComponentProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Retour à l'accueil (nom du site, « index ») : vers le plateau si c'est la vue où l'on était,
// sinon vers l'index. La vue est notée par HomeViews dans sessionStorage (« vue-accueil »).
export const CLE_VUE = "vue-accueil";

export function LienAccueil(props: Omit<ComponentProps<typeof Link>, "href">) {
  const surPlateau = usePathname().startsWith("/plateau");
  const [plateau, setPlateau] = useState(false);
  useEffect(() => {
    // lu après l'hydratation : sessionStorage n'existe que dans le navigateur
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setPlateau(sessionStorage.getItem(CLE_VUE) === "plateau"); } catch {}
  }, []);
  return <Link href={surPlateau || plateau ? "/plateau" : "/"} {...props} />;
}
