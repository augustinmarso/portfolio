import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { ContactPage } from "@/components/pages/contact";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contacter Augustin Marsollier, designer objet et service à Paris : projets, collaborations, stages, appel visio.",
  alternates: { canonical: absolute("/contact/"), languages: { fr: absolute("/contact/"), en: absolute("/en/contact/") } },
  openGraph: { url: absolute("/contact/"), title: "Contact · Augustin Marsollier" },
};

export default function Page() {
  return <ContactPage lang="fr" />;
}
