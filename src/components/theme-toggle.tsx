"use client";

// Bouton de l'en-tête : passe de la version noir sur blanc à la version bleu sur beige.
// La pastille montre les couleurs de l'autre version. Le choix est gardé dans le navigateur
// et remis avant l'affichage par le script de layout.tsx (pas de clignotement).
export function ThemeToggle() {
  const toggle = () => {
    const on = document.documentElement.classList.toggle("ostensoir");
    try {
      if (on) localStorage.setItem("couleurs", "ostensoir");
      else localStorage.removeItem("couleurs");
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Changer les couleurs du site"
      title="Changer les couleurs"
      className="size-4 shrink-0 self-center rounded-full border-2 border-[#615d93] bg-[#f3ede1] transition-transform hover:scale-125 ostensoir:border-neutral-900 ostensoir:bg-white"
    />
  );
}
