import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { ContactPage } from "@/components/pages/contact";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Augustin Marsollier, object and service designer in Paris: projects, collaborations, internships, video call.",
  alternates: { canonical: absolute("/en/contact/"), languages: { fr: absolute("/contact/"), en: absolute("/en/contact/") } },
  openGraph: { url: absolute("/en/contact/"), title: "Contact · Augustin Marsollier", locale: "en_GB" },
};

export default function Page() {
  return <ContactPage lang="en" />;
}
