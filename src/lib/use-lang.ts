import { usePathname } from "next/navigation";
import { estAnglais, type Lang } from "@/lib/i18n";

// Composants client : la langue se lit dans l'adresse (/en/… → anglais).
export const useLang = (): Lang => (estAnglais(usePathname()) ? "en" : "fr");
