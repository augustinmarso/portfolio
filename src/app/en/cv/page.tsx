import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { CvPage } from "@/components/pages/cv";

export const metadata: Metadata = {
  title: "CV",
  description: "Augustin Marsollier's CV: DSAA Product Design and DN MADE Object/Service at ENSAAMA, internships, commitments and skills (Rhino, Blender, prototyping).",
  alternates: { canonical: absolute("/en/cv/"), languages: { fr: absolute("/cv/"), en: absolute("/en/cv/") } },
  openGraph: { url: absolute("/en/cv/"), title: "CV · Augustin Marsollier", locale: "en_GB" },
};

export default function Page() {
  return <CvPage lang="en" />;
}
