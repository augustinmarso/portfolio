"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Le plateau est devenu la vue de l'accueil (une seule vue, choisie dans l'éditeur) : l'ancienne adresse y renvoie.
export default function PlateauPage() {
  const router = useRouter();
  useEffect(() => router.replace("/"), [router]);
  return null;
}
