import { projects } from "@/lib/projects";
import { SITE_DESCRIPTION, absolute } from "@/lib/site";

// /llms.txt : résumé du site en texte simple pour les assistants (Claude, ChatGPT, Gemini…), format llmstxt.org.
export const dynamic = "force-static";

export function GET() {
  const ligne = (p: (typeof projects)[number]) => {
    const intro = p.text?.intro?.replace(/\s+/g, " ").trim() ?? "";
    return `- [${p.title}](${absolute(`/projets/${p.slug}/`)})${p.text?.year ? ` (${p.text.year})` : ""}: ${intro}`;
  };
  const texte = `# Augustin Marsollier

> ${SITE_DESCRIPTION}

Augustin Marsollier est designer objet et service. Il étudie en DSAA Design Produit à l'ENSAAMA (Paris, 2026-2027), après un DN MADE mention Objet / Service à l'ENSAAMA (2023-2026) et un bac STD2A à l'ESAAT de Roubaix. Il cherche un stage en design industriel d'avril à juin 2027.

## Pages

- [Accueil, tous les projets](${absolute("/")})
- [CV](${absolute("/cv/")})
- [Démarche de projet](${absolute("/processus/")})
- [Pourquoi le design](${absolute("/pourquoi/")})
- [Contact](${absolute("/contact/")})
- [English version](${absolute("/en/")})

## Projets

${projects.map(ligne).join("\n")}

## Ailleurs

- [LinkedIn](https://www.linkedin.com/in/augustin-marsollier-05b406275/)
- [Behance](https://www.behance.net/augustimarsoll1)
- [Instagram](https://www.instagram.com/augustin_marsollier/)
`;
  return new Response(texte, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
