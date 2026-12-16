import type { Metadata } from "next";
import { absolute } from "@/lib/site";
import { ProcessusPage } from "@/components/pages/processus";

export const metadata: Metadata = {
  title: "Process",
  description: "Augustin Marsollier's design process: observe, search, model, prototype and pass on, step by step.",
  alternates: { canonical: absolute("/en/processus/"), languages: { fr: absolute("/processus/"), en: absolute("/en/processus/") } },
  openGraph: { url: absolute("/en/processus/"), title: "Process · Augustin Marsollier", locale: "en_GB" },
};

export default function Page() {
  return <ProcessusPage lang="en" />;
}
