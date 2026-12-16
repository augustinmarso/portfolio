// Pages anglaises : la mise en page racine reste celle du site (lang="fr") ; la langue du document passe
// en anglais avant l'affichage. Titre des onglets en anglais.
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Portfolio Augustin Marsollier, object and service designer", template: "%s · Portfolio Augustin Marsollier" },
};

export default function EnLayout({ children }: LayoutProps<"/en">) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang="en"` }} />
      {children}
    </>
  );
}
