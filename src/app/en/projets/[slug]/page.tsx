import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectPageView } from "@/components/project-view";
import { getProject, projects } from "@/lib/projects";
import { absolute, descriptionProjet, ogImage, titreProjet } from "@/lib/site";

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/en/projets/[slug]">): Promise<Metadata> {
  const project = getProject((await params).slug, "en");
  if (!project) return { title: "Project" };
  const url = absolute(`/en/projets/${project.slug}/`);
  const titre = titreProjet(project.slug, project.title, "en");
  const description = descriptionProjet(project.text?.accroche, project.text?.intro, `${project.title}, a project by Augustin Marsollier.`);
  return {
    title: titre,
    description,
    alternates: { canonical: url, languages: { fr: absolute(`/projets/${project.slug}/`), en: url } },
    openGraph: {
      type: "article",
      locale: "en_GB",
      url,
      title: `${titre} · Augustin Marsollier`,
      description,
      images: [{ url: ogImage(project.slug), width: 1200, height: 630, alt: project.title }],
    },
    twitter: { card: "summary_large_image", title: titre, description, images: [ogImage(project.slug)] },
  };
}

export default async function ProjectPageEn({ params }: PageProps<"/en/projets/[slug]">) {
  const project = getProject((await params).slug, "en");
  if (!project) notFound();
  return <ProjectPageView project={project} lang="en" />;
}
