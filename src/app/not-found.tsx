"use client";

import { useEffect } from "react";
import { asset } from "@/lib/projects";

// Lien cassé : GitHub Pages sert cette page (404.html), qui renvoie aussitôt à l'accueil (anglais sous /en).
export default function NotFound() {
  useEffect(() => {
    const base = asset("");
    window.location.replace(asset(window.location.pathname.startsWith(`${base}/en`) ? "/en/" : "/"));
  }, []);
  return (
    <main className="px-4 py-10 sm:px-6">
      <a href={asset("/")} className="underline underline-offset-4">
        ← revenir à l&apos;index des projets
      </a>
    </main>
  );
}
