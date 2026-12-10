import courts from "@/data/liens-courts.json";
import tous from "@/data/projects.json";
import { getProject } from "@/lib/projects";
import ProjectPage, { generateMetadata as projectMetadata } from "../projets/[slug]/page";

// Adresses courtes pour les mails (augustinmarsollier.fr/lundis/) : la page projet elle-même,
// pas une redirection. La balise canonical reste /projets/<slug>/.
const table = courts as Record<string, string>;

export const dynamicParams = false;

export function generateStaticParams() {
  const existe = new Set((tous as { slug: string }[]).map((p) => p.slug));
  for (const [court, slug] of Object.entries(table)) {
    if (!existe.has(slug)) throw new Error(`liens-courts.json : « ${court} » vise un projet inconnu (${slug})`);
  }
  // un projet masqué dans site.json n'a pas de page, donc pas d'adresse courte non plus
  return Object.keys(table).filter((court) => getProject(table[court])).map((court) => ({ court }));
}

const versProjet = async (params: Promise<{ court: string }>) => ({ slug: table[(await params).court] });

export function generateMetadata({ params }: PageProps<"/[court]">) {
  return projectMetadata({ params: versProjet(params) } as PageProps<"/projets/[slug]">);
}

export default function CourtPage({ params }: PageProps<"/[court]">) {
  return ProjectPage({ params: versProjet(params) } as PageProps<"/projets/[slug]">);
}
