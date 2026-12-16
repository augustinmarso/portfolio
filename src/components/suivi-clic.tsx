"use client";

import { useEffect } from "react";

// Arrivée depuis un lien d'un mail de candidature (?c=<code de l'entreprise>) : on le signale au script
// Google d'Augustin, qui note le clic dans le Sheet de suivi du stage, puis on retire ?c= de l'adresse.
// (« c » est réservé côté Google : le script reçoit le code dans « qui ».)
const SCRIPT = "https://script.google.com/macros/s/AKfycbwc07gxvJRJWkpt0VUrH4pIzHgSXRs5bOFWgt1cQZQYZBkwAQqzLD6Ml1hBLILmCeM9/exec";

export function SuiviClic() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const c = url.searchParams.get("c");
    if (!c || !/^[a-z0-9-]{2,40}$/.test(c)) return;
    fetch(`${SCRIPT}?qui=${c}&p=${encodeURIComponent(url.pathname)}`, { mode: "no-cors", keepalive: true }).catch(() => {});
    url.searchParams.delete("c");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  return null;
}
