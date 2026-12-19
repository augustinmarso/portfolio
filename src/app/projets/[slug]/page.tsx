import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectPageView } from "@/components/project-view";
import { getProject, projects } from "@/lib/projects";
import { absolute, descriptionProjet, ogImage, titreProjet } from "@/lib/site";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projets/[slug]">): Promise<Metadata> {
  const project = getProject((await params).slug);
  if (!project) return { title: "Projet" };
  const url = absolute(`/projets/${project.slug}/`);
  const titre = titreProjet(project.slug, project.title);
  const description = descriptionProjet(project.text?.accroche, project.text?.intro, `${project.title}, projet d'Augustin Marsollier.`);
  return {
    title: titre,
    description,
    alternates: { canonical: url, languages: { fr: url, en: absolute(`/en/projets/${project.slug}/`) } },
    openGraph: {
      type: "article",
      url,
      title: `${titre} · Augustin Marsollier`,
      description,
      images: [{ url: ogImage(project.slug), width: 1200, height: 630, alt: project.title }],
    },
    twitter: { card: "summary_large_image", title: titre, description, images: [ogImage(project.slug)] },
  };
}

export default async function ProjectPage({ params }: PageProps<"/projets/[slug]">) {
  const project = getProject((await params).slug);
  if (!project) notFound();
  return <ProjectPageView project={project} />;
}
