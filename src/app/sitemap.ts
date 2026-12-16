import type { MetadataRoute } from "next";
import { hidden, projects } from "@/lib/projects";
import { absolute, ogImage } from "@/lib/site";

// Généré au build (fichier statique /sitemap.xml), à déclarer dans Google Search Console.
// Export statique (GitHub Pages) : fichier généré une fois au build.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: absolute("/"), lastModified: now, changeFrequency: "monthly", priority: 1 },
    { url: absolute("/processus/"), lastModified: now, changeFrequency: "yearly", priority: 0.7 },
    { url: absolute("/arbre/"), lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: absolute("/arbre/paysage/"), lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: absolute("/pourquoi/"), lastModified: now, changeFrequency: "yearly", priority: 0.7 },
    { url: absolute("/cv/"), lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: absolute("/contact/"), lastModified: now, changeFrequency: "yearly", priority: 0.6 },
    // version anglaise : mêmes pages sous /en/
    ...["/", "/processus/", "/pourquoi/", "/cv/", "/contact/"].map((p) => ({ url: absolute(`/en${p}`), lastModified: now, changeFrequency: "yearly" as const, priority: 0.5 })),
    ...projects.map((p) => ({
      url: absolute(`/projets/${p.slug}/`),
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.8,
      // toutes les planches visibles du projet : elles peuvent sortir dans Google Images
      images: [ogImage(p.slug), ...p.images.filter((_, i) => !hidden(p, i)).map((im) => absolute(im.src))],
    })),
    ...projects.map((p) => ({ url: absolute(`/en/projets/${p.slug}/`), lastModified: now, changeFrequency: "yearly" as const, priority: 0.6 })),
  ];
}
