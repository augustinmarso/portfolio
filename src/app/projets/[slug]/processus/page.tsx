import { asset, projects } from "@/lib/projects";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export const metadata = { robots: { index: false } };

// Ancienne adresse de l'onglet « processus » : tout est désormais sur la page du projet.
export default async function ProjectProcessPage({ params }: PageProps<"/projets/[slug]/processus">) {
  const url = asset(`/projets/${(await params).slug}/`);
  return (
    <main className="p-6">
      <meta httpEquiv="refresh" content={`0;url=${url}`} />
      <a href={url} className="underline">voir le projet</a>
    </main>
  );
}
