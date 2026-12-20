"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Suivi des candidatures de stage. Un lien d'un mail arrive avec ?c=<code de l'entreprise> : on garde ce code
// dans le navigateur, puis on signale au script Google d'Augustin (onglet « Clics » du Sheet de suivi) l'arrivée,
// les pages vues, le temps de lecture et les clics. Sans code, rien n'est envoyé.
// (« c » est réservé côté Google : le script reçoit le code dans « qui ».)
const SCRIPT = "https://script.google.com/macros/s/AKfycbwc07gxvJRJWkpt0VUrH4pIzHgSXRs5bOFWgt1cQZQYZBkwAQqzLD6Ml1hBLILmCeM9/exec";
const CODE = /^[a-z0-9-]{2,40}$/;

function envoie(c: string, ev: string, p: string, plus: Record<string, string> = {}) {
  const q = new URLSearchParams({ qui: c, ev, p, vis: sessionStorage.getItem("suivi-visite") ?? "", ...plus });
  fetch(`${SCRIPT}?${q}`, { mode: "no-cors", keepalive: true }).catch(() => {});
}

function appareil() {
  const u = navigator.userAgent;
  const dans = (noms: [string, string][]) => noms.find(([n]) => u.includes(n))?.[1] ?? "?";
  // L'ordre compte : Android se dit aussi Linux, Edge et Opera se disent aussi Chrome, Chrome se dit aussi Safari.
  const os = dans([["iPhone", "iPhone"], ["iPad", "iPad"], ["Android", "Android"], ["Windows", "Windows"], ["Macintosh", "Mac"], ["Linux", "Linux"]]);
  const nav = dans([["Edg", "Edge"], ["OPR", "Opera"], ["Firefox", "Firefox"], ["Chrome", "Chrome"], ["Safari", "Safari"]]);
  return `${os} · ${nav}`;
}

export function SuiviClic() {
  const page = usePathname();

  useEffect(() => {
    let c: string | null;
    try {
      const url = new URL(window.location.href);
      const recu = url.searchParams.get("c");
      if (recu && CODE.test(recu)) {
        // ?c=stop efface le code (pour Augustin, après un essai de ses propres liens).
        if (recu === "stop") localStorage.removeItem("suivi");
        else localStorage.setItem("suivi", recu);
        url.searchParams.delete("c");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      }
      c = localStorage.getItem("suivi");
      if (!c) return;
      if (sessionStorage.getItem("suivi-visite")) envoie(c, "page", page);
      else {
        sessionStorage.setItem("suivi-visite", Math.random().toString(36).slice(2, 8));
        envoie(c, recu ? "arrivée" : "retour", page, {
          app: appareil(),
          ecr: `${screen.width}×${screen.height}`,
          lng: navigator.language,
          fus: Intl.DateTimeFormat().resolvedOptions().timeZone,
          ref: document.referrer,
        });
      }
    } catch {
      return; // stockage refusé (navigation privée stricte) : pas de suivi
    }
    const code = c;

    // Temps passé à lire la page (onglet visible) et plus bas point atteint.
    let debut = Date.now(), bas = 0;
    const defile = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bas = Math.max(bas, h > 0 ? Math.min(100, Math.round((window.scrollY / h) * 100)) : 100);
    };
    const lecture = () => {
      const s = Math.round((Date.now() - debut) / 1000);
      if (s >= 2) envoie(code, "lecture", page, { det: `${s} s, descendu à ${bas} %` });
      debut = Date.now();
    };
    const visible = () => (document.hidden ? lecture() : (debut = Date.now()));
    const clic = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("a, button, [role=button]");
      if (!el) return;
      const nom = (el.textContent || el.getAttribute("aria-label") || el.getAttribute("title") || el.querySelector("img")?.alt || "").trim().replace(/\s+/g, " ").slice(0, 80);
      const vers = el instanceof HTMLAnchorElement ? el.getAttribute("href") ?? "" : "";
      envoie(code, "clic", page, { det: `${nom || "(sans nom)"}${vers ? ` → ${vers}` : ""}` });
    };
    defile();
    window.addEventListener("scroll", defile, { passive: true });
    document.addEventListener("visibilitychange", visible);
    document.addEventListener("click", clic, true);
    return () => {
      lecture();
      window.removeEventListener("scroll", defile);
      document.removeEventListener("visibilitychange", visible);
      document.removeEventListener("click", clic, true);
    };
  }, [page]);
  return null;
}
