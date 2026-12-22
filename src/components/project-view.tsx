import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { FileText, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { ColonneCollante } from "@/components/colonne-collante";
import { SiteHeader } from "@/components/site-header";
import { FadeImg } from "@/components/fade-img";
import { EnCours } from "@/components/en-cours";
import { VideoPlayer } from "@/components/video-player";
import { BoucleVideo } from "@/components/boucle-video";
import { YouTubeEmbed } from "@/components/youtube-embed";
import { AppTelephone } from "@/components/app-telephone";
import { LudiloveBento } from "@/components/ludilove-bento";
import { LudiloveUiBento } from "@/components/ludilove-ui-bento";
import { MemoireBook } from "@/components/memoire-book";
import { PointsDeVueBento } from "@/components/points-de-vue-bento";
import { PartnerLogo } from "@/components/partner-logos";
import embeds from "@/data/embeds.json";
import { pageCv } from "@/lib/pages";
import { asset, plateStep, projectsFor, viewIndices, type Project } from "@/lib/projects";
import { loc, t, type Lang } from "@/lib/i18n";
import { absolute, jsonLd, ogImage, PERSON } from "@/lib/site";

// Page d'un projet, d'un seul tenant : le processus étape par étape (méthode de la page Processus),
// puis le produit fini. Un bouton en haut saute directement au produit (#produit).
export function ProjectPageView({ project, lang = "fr" }: { project: Project; lang?: Lang }) {
  const projects = projectsFor(lang);
  const tr = (fr: string) => t(lang, fr);
  const i = projects.findIndex((p) => p.slug === project.slug);
  const next = projects[(i + 1) % projects.length];
  const text = project.text;
  // Vidéos d'autres chaînes (droits non cédés) : lecteur YouTube intégré, jamais une copie du fichier.
  const embedList =
    (embeds as Record<string, { youtube: string; title: string; credit: string; vertical: boolean }[]>)[project.slug] ?? [];
  const video = project.video;
  // vidéo en boucle placée après la 1re planche (comme sur Behance) plutôt qu'en tête
  const boucleApres1 = project.slug === "porte-cle-jeton-de-caddie";
  // film vertical : dans la colonne de côté, accroché pendant le défilement, comme les vidéos de téléphone
  const boucleCote = !!video || project.slug === "les-mauvais-lundis";
  // De passager à équipier : le téléphone d'abord, accroché bien plus longtemps (sa vidéo dure plus d'une minute),
  // le voilier en 3D n'arrive qu'ensuite (demande d'Augustin du 19/12/2026). En largeurs d'écran (vw) : les planches
  // grandissent avec la largeur, la piste garde ainsi la même part de la page (≈ la moitié) sur tous les écrans.
  const piste = project.slug === "de-passager-a-equipier" ? "md:min-h-[600vw]" : "md:min-h-[260dvh]";
  // KAI : le film des essais de chaleur va dans le processus (étape 4, « éprouver »), pas dans la colonne de côté
  const videoDedans = project.slug === "kai";
  // Mémoire « La société de jeux » : ses 17 doubles pages en image sont remplacées par le mémoire
  // mis en page dans le site (vrai texte en Scoutie Sans, BD et flèches gardées), en pleine largeur.
  // Il remplace toutes les planches du produit ; les croquis restent dans le processus.
  const memoire = project.slug === "la-societe-de-jeux";
  const shown = memoire ? [] : viewIndices(project, "produit");
  // processus regroupé par étapes de la méthode (planches sans étape : un dernier groupe, étape 0)
  const groups: { step: number; plates: number[] }[] = [];
  for (const n of viewIndices(project, "processus")) {
    const step = plateStep(project, n);
    const last = groups.at(-1);
    if (last?.step === step) last.plates.push(n);
    else groups.push({ step, plates: [n] });
  }
  const first = groups[0]?.plates[0] ?? shown[0];
  // Étiquettes façon fiche technique (esprit utilitaire ISPA) : n° de planche dans l'ordre de lecture,
  // référence du projet (initiales du nom + année) et n° de série dans le portfolio.
  const pageOrder = [...groups.flatMap((g) => g.plates), ...shown];
  const plateNo = (n: number) => String(pageOrder.indexOf(n) + 1).padStart(2, "0");
  const words = project.slug.split("-").filter((w) => w.length > 2);
  const code = (words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? project.slug).slice(0, 3)).toUpperCase().slice(0, 4);
  const ref = ["AM", code, text?.year?.slice(-2)].filter(Boolean).join("-");
  // n° de série dans l'ordre de création : le plus ancien projet est le 01 (même année : ordre de projects.json)
  const parDate = [...projects].sort((a, b) => (a.text?.year ?? "").localeCompare(b.text?.year ?? ""));
  const serial = `${String(parDate.findIndex((p) => p.slug === project.slug) + 1).padStart(2, "0")}/${projects.length}`;
  const dtCls = "pt-1 font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-muted-foreground";
  const tag = "inline-block border border-current font-mono uppercase tracking-[0.12em]";
  // taille choisie dans l'éditeur : « grande » (pleine largeur) ou « petite » (demi-largeur)
  const fileOf = (n: number) => project.images[n].src.split("/").pop() ?? "";
  const petite = (n: number) => !!text?.petites?.includes(fileOf(n));
  const grande = (n: number) => !!text?.grandes?.includes(fileOf(n));
  // logos des partenaires du projet (liste tenue dans pages/cv.json, section « partenaires » du CV)
  const partners = pageCv(lang).partenaires.filter((p) => p.projet === project.slug);

  // Projet en plusieurs jeux (kit Fables) : dessin vectoriel d'un jeu, teint de la couleur du texte (suit le thème) :
  // le SVG sert de masque à un fond « currentColor » ; l'image invisible donne la taille.
  type Jeu = NonNullable<NonNullable<typeof text>["jeux"]>[number];
  const ancreJeu = (j: Jeu) => `jeu-${j.planche.replace(/\.\w+$/, "")}`;
  const picto = (j: Jeu, hauteur: string) => (
    <span
      aria-hidden
      className="inline-block bg-current"
      style={{
        maskImage: `url(${asset(j.image)})`,
        WebkitMaskImage: `url(${asset(j.image)})`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset(j.image)} alt="" className={cn(hauteur, "w-auto opacity-0")} />
    </span>
  );

  // Bouton en haut : saute directement au produit final.
  const tabs = groups.length > 0 && (
    <nav aria-label={tr("Sommaire du projet")} className="mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-base font-semibold tracking-tight">
      <a href="#produit" className="border-b-2 border-foreground pb-0.5">
        {tr("produit final")} <span aria-hidden>↓</span>
      </a>
    </nav>
  );

  const figure = (n: number, half = false) => {
    const img = project.images[n];
    const caption = text?.captions[n];
    const lire = text?.lire?.[img.src.split("/").pop() ?? ""];
    const logiciel = text?.logiciels?.[fileOf(n)];
    const image = (
      <FadeImg
        src={img.src}
        sm={img.sm}
        alt={caption ? `${project.title} : ${caption}` : `${project.title}, ${tr("planche")} ${n + 1}`}
        width={img.width}
        height={img.height}
        priority={n === first && !video}
        sizes={half ? "(min-width: 768px) 33vw, 100vw" : "(min-width: 768px) 66vw, 100vw"}
      />
    );
    return (
      <figure key={img.src} id={`planche-${fileOf(n).replace(/\.\w+$/, "")}`} className="planche-entre scroll-mt-24">
        {lire ? (
          <a href={asset(lire)} target="_blank" rel="noreferrer" title={tr("lire le document")} className="block">
            {image}
          </a>
        ) : (
          image
        )}
        {caption && (
          <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">
            {pageOrder.includes(n) && <span className={cn(tag, "mr-2 px-1 align-[1px] text-[10px] leading-4")}>pl. {plateNo(n)}</span>}
            {caption.toLowerCase()}
            {logiciel && ` · ${tr("logiciel")} : ${logiciel.toLowerCase()}`}
            {lire && (
              <a href={asset(lire)} target="_blank" rel="noreferrer" className="ml-2 text-foreground underline decoration-1 underline-offset-4">
                {tr("lire (pdf)")}
              </a>
            )}
          </figcaption>
        )}
      </figure>
    );
  };

  // Cartouche de plan (NF EN ISO 7200), en pied de page projet : esprit dessin industriel.
  const cartouche = (
    <dl className="mt-16 grid grid-cols-2 border-l border-t border-[var(--grid)] font-mono text-[10px] uppercase leading-tight sm:grid-cols-4 lg:grid-cols-8 [&>div]:border-b [&>div]:border-r [&>div]:border-[var(--grid)] [&>div]:px-2 [&>div]:py-1.5 [&_dd]:mt-0.5 [&_dt]:text-muted-foreground">
      <div className="col-span-2"><dt>{tr("titre")}</dt><dd className="normal-case">{project.title}</dd></div>
      <div><dt>{tr("réf.")}</dt><dd>{ref}</dd></div>
      <div><dt>{tr("commencé en")}</dt><dd>{text?.year}</dd></div>
      <div><dt>{tr("dessiné par")}</dt><dd>a. marsollier</dd></div>
      <div><dt>{tr("format · unités")}</dt><dd>A4 ISO 216 · <span className="normal-case">mm</span></dd></div>
      <div>
        <dt>{tr("projection")}</dt>
        <dd className="flex items-center gap-1.5">
          {/* symbole de la projection européenne (ISO 5456-2) : tronc de cône et ses deux cercles */}
          <svg viewBox="0 0 28 12" className="h-3 w-7" fill="none" stroke="currentColor" strokeWidth="1" aria-label={tr("projection européenne")}>
            <path d="M2 4 L12 1 L12 11 L2 8 Z" />
            <circle cx="21" cy="6" r="5" />
            <circle cx="21" cy="6" r="2" />
          </svg>
          ISO 5456-2
        </dd>
      </div>
      <div><dt>{tr("norme · feuille")}</dt><dd>NF EN ISO 7200 · {serial}</dd></div>
    </dl>
  );

  const nextLink = (
    <>
    {cartouche}
    <Link href={loc(lang, `/projets/${next.slug}`)} className="group mt-12 flex items-end justify-between gap-6 border-t pt-6">
      <div>
        <span className="text-lg font-semibold text-muted-foreground">{tr("projet suivant")}</span>
        <p className="text-3xl font-bold lowercase tracking-tight group-hover:underline sm:text-5xl">{next.title}</p>
      </div>
      <Image
        src={next.cover.src}
        alt=""
        width={next.cover.width}
        height={next.cover.height}
        className="hidden h-28 w-auto object-cover sm:block"
      />
    </Link>
    </>
  );

  const structured = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: project.text?.intro,
    url: absolute(loc(lang, `/projets/${project.slug}/`)),
    image: ogImage(project.slug),
    dateCreated: project.text?.year ?? undefined,
    keywords: project.text?.themes.map(tr).join(", "),
    inLanguage: lang,
    creator: PERSON,
  };

  // fil d'Ariane pour les moteurs : accueil > projet (affiché à la place de l'adresse dans les résultats)
  const fil = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Augustin Marsollier", item: absolute(loc(lang, "/")) },
      { "@type": "ListItem", position: 2, name: project.title },
    ],
  };

  return (
    <main className="w-full px-4 pb-16 pt-4 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([structured, fil]) }} />
      <SiteHeader active={null} retour />

      <section className={cn("grid gap-x-16 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:pt-4 lg:gap-x-28", !text?.accroche && "gap-y-10")}>
        {/* la grande phrase du projet : juste au-dessus des images, avant tous les textes (en tête sur téléphone) */}
        {text?.accroche && (
          <p className="animate-in fade-in slide-in-from-bottom-2 duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] fill-mode-backwards motion-reduce:animate-none max-w-4xl text-balance py-14 text-3xl font-bold leading-[1.05] tracking-tight sm:text-4xl md:col-start-2 md:row-start-1 md:mx-auto md:py-24 md:text-center md:text-5xl">
            {text.accroche}
          </p>
        )}
        {/* Texte figé : collé à sa position de départ (barre 52 px + marges 16 + 16), il ne bouge jamais ;
            plus haut que la place (écran − 84 px en haut − 64 px de marge basse), il défile dans sa propre colonne. */}
        <ColonneCollante
          className={cn(
            "animate-in fade-in slide-in-from-bottom-2 duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] fill-mode-backwards motion-reduce:animate-none delay-75",
            text?.accroche && "pb-10 md:col-start-1 md:row-span-2 md:row-start-1",
            boucleCote || embedList.length
              ? "md:pb-4" // projets avec téléphone ou vidéos YouTube : le texte défile avec la page (sinon colonne figée, vidéos coupées)
              : "md:sticky md:top-[84px] md:self-start md:pb-4",
          )}
        >
          <h1 className="text-4xl font-bold lowercase leading-[0.95] tracking-tight sm:text-5xl">{project.title}</h1>
          <p className={cn(tag, "mt-3 px-1.5 py-0.5 text-[11px] leading-4")}>
            {tr("réf.")} {ref} <span aria-hidden>·</span> {tr("n°")} {serial}
          </p>
          {text?.enCours && <EnCours lang={lang} className="ml-2 mt-3 align-top px-1.5 py-0.5 text-[11px] leading-4" />}
          {tabs}
          {text?.jeux?.length ? (
            <nav aria-label={tr("Les jeux du projet")} className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-4">
              {text.jeux.map((j) => (
                <a key={j.planche} href={`#${ancreJeu(j)}`} title={j.titre} aria-label={j.titre} className="text-foreground transition-opacity hover:opacity-60">
                  {picto(j, "h-20")}
                </a>
              ))}
            </nav>
          ) : null}

          <dl className="mt-10 grid gap-2 text-base font-semibold leading-snug tracking-tight">
            {text?.year && (
              <div className="flex gap-2">
                <dt className={dtCls}>{tr("commencé en")}</dt>
                <dd>{text.year}</dd>
              </div>
            )}
            {text?.context && (
              <div className="flex gap-2">
                <dt className={cn(dtCls, "shrink-0")}>{tr("contexte")}</dt>
                <dd className="lowercase">
                  {/* « ensaama » mène à la page de l'école sur ce projet (ou sa formation). */}
                  {text.ensaama
                    ? text.context.split(/(ENSAAMA)/).map((part, n) =>
                        part === "ENSAAMA" ? (
                          <a key={n} href={text.ensaama} target="_blank" rel="noreferrer" className="underline decoration-1 underline-offset-4 hover:text-muted-foreground">
                            {part}
                          </a>
                        ) : (
                          part
                        )
                      )
                    : text.context}
                </dd>
              </div>
            )}
            {text?.team && (
              <div className="flex gap-2">
                <dt className={cn(dtCls, "shrink-0")}>{tr("équipe")}</dt>
                <dd className="lowercase">{text.team}</dd>
              </div>
            )}
            {text?.presse?.length ? (
              <div className="flex gap-2">
                <dt className={cn(dtCls, "shrink-0")}>{tr("presse")}</dt>
                <dd className="grid gap-1 lowercase">
                  {text.presse.map((a) => (
                    <a key={a.url} href={a.url} title={a.titre} target="_blank" rel="noreferrer" className="underline decoration-1 underline-offset-4 hover:text-muted-foreground">
                      {a.media}, {a.date}
                    </a>
                  ))}
                </dd>
              </div>
            ) : null}
            {text?.etudes?.length ? (
              <div className="flex gap-2">
                <dt className={cn(dtCls, "shrink-0")}>{tr("études")}</dt>
                <dd className="grid gap-1 lowercase">
                  {text.etudes.map((e) => (
                    <a key={e.url} href={e.url} title={e.titre} target="_blank" rel="noreferrer" className="hover:text-muted-foreground">
                      <span className="underline decoration-1 underline-offset-4">{e.auteurs}, {e.annee}</span> : {e.sujet}
                    </a>
                  ))}
                </dd>
              </div>
            ) : null}
            {text?.themes.length ? (
              <div className="flex gap-2">
                <dt className={dtCls}>{tr("thèmes")}</dt>
                <dd>
                  {text.themes.map((t, n) => (
                    <span key={t}>
                      {/* le tag s'ouvre choisi dans l'arborescence, avec les tags qui le croisent */}
                      <Link href={loc(lang, `/?vue=arborescence&theme=${encodeURIComponent(t)}`)} className="underline-offset-4 hover:underline">
                        {tr(t)}
                      </Link>
                      {n < text.themes.length - 1 && ", "}
                    </span>
                  ))}
                </dd>
              </div>
            ) : null}
            {!memoire && (
              <div className="flex gap-2">
                <dt className={dtCls}>{tr("planches")}</dt>
                <dd>{project.images.length - (text?.masquees?.length ?? 0)}</dd>
              </div>
            )}
          </dl>

          {text?.brief && (
            <a
              href={text.brief.startsWith("/") ? asset(text.brief) : text.brief}
              target="_blank"
              rel="noreferrer"
              className="mt-8 mr-8 inline-flex items-center gap-2 text-base font-semibold tracking-tight underline-offset-4 hover:underline"
            >
              {tr("lire le brief")} {/\.pdf$/i.test(text.brief) ? <FileText aria-hidden className="size-5" /> : <Globe aria-hidden className="size-5" />}
            </a>
          )}
          {text?.memoire && (
            <Link
              href={loc(lang, `/projets/${text.memoire}/`)}
              className="mt-8 mr-8 inline-flex items-center gap-2 text-base font-semibold tracking-tight underline-offset-4 hover:underline"
            >
              {tr("lire le mémoire")} <FileText aria-hidden className="size-5" />
            </Link>
          )}
          {/* Sur ordinateur, l'app s'ouvre dans un cadre de téléphone (ou d'ordinateur : demoVue « pc ») par-dessus la page. */}
          {text?.demo && (
            <AppTelephone
              src={text.demo}
              title={project.title}
              vue={text.demoVue}
              className="mt-8 inline-flex items-center gap-2 text-base font-semibold tracking-tight underline-offset-4 hover:underline"
            >
              {tr("tester l’application")} <Globe aria-hidden className="size-5" />
            </AppTelephone>
          )}

          {partners.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4" aria-label={tr("Partenaires du projet")}>
              {partners.map((p) => (
                <span key={p.nom}>
                  <PartnerLogo p={p} scale={0.85} />
                </span>
              ))}
            </div>
          )}

          {text?.intro && <p className="mt-10 max-w-prose text-base leading-relaxed">{text.intro}</p>}


          {/* Exception : le téléphone sous le texte ; une fois apparu, il reste fixe pendant le défilement. */}
          {/* Avec une vidéo 3D en dessous : le téléphone reste accroché le long d'une piste haute (≈ 2 écrans
              de défilement, la moitié de la page pour De passager à équipier) ; la vidéo 3D n'arrive qu'à la fin de cette piste, puis reste accrochée à son tour. */}
          {video && !videoDedans && (
            <div className={cn("mt-12", project.boucle && piste)}>
              <figure className="md:sticky md:top-[84px]">
                <VideoPlayer src={video.src} poster={video.poster} label={`${tr("Vidéo de présentation")} : ${project.title}`} phone={video.src.endsWith("/de-passager-a-equipier.mp4") || video.src.endsWith("/ludilove.mp4")} />
              </figure>
            </div>
          )}
          {boucleCote && project.boucle && (
            <figure className="mt-12 md:sticky md:top-[84px]">
              <BoucleVideo video={project.boucle} label={`${project.title} ${tr("en 3D")}`} />
              {text?.legendeBoucle && (
                <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">{text.legendeBoucle}</figcaption>
              )}
            </figure>
          )}
          {embedList.map((embed) => (
            <figure key={embed.youtube} className="mt-12">
              <YouTubeEmbed id={embed.youtube} title={embed.title} vertical={embed.vertical} />
              <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">{tr(embed.credit)}</figcaption>
            </figure>
          ))}
        </ColonneCollante>

        <div className={cn("grid gap-24 sm:gap-32", text?.accroche && "md:col-start-2 md:row-start-2")}>
          {/* Processus : dans l'ordre des étapes de la méthode, sans intertitre — notes du projet,
              puis ses planches regroupées deux par deux (seule ou en trop : la première en pleine largeur). */}
          {groups.map(({ step, plates }) => (
            <section key={step} className="grid gap-10">
              {step > 0 && text?.notesEtapes?.[step] && (
                <div className="grid max-w-prose gap-3 text-lg leading-relaxed">
                  {text.notesEtapes[step].map((para) => (
                    <p key={para}>{para}</p>
                  ))}
                </div>
              )}
              {video && videoDedans && step === 4 && (
                <figure>
                  <VideoPlayer src={video.src} poster={video.poster} label={`${tr("Essais de chaleur")} : ${project.title}`} />
                  <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">
                    {tr("la chaleur dans cinq versions, de V1 à V5, simulée")}
                  </figcaption>
                </figure>
              )}
              <div className="grid items-start gap-x-10 gap-y-16 sm:grid-cols-2 sm:gap-y-24">
                {plates.map((n, k) => {
                  const wide = grande(n) || (k === 0 && plates.length % 2 === 1 && !petite(n));
                  return (
                    <div key={n} className={cn(wide && "sm:col-span-2")}>
                      {figure(n, !wide)}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          {/* Produit : l'aboutissement, en pleine largeur. */}
          {groups.length > 0 && (
            <h2 id="produit" className="scroll-mt-24 border-t pt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              {tr("produit final")}
            </h2>
          )}
          {project.boucle && !boucleCote && !boucleApres1 && (
            <figure>
              <BoucleVideo video={project.boucle} label={`${project.title} ${tr("en 3D")}`} />
              {text?.legendeBoucle && (
                <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">{text.legendeBoucle}</figcaption>
              )}
            </figure>
          )}
          {/* le mémoire commence par sa première de couverture */}
          {memoire && <MemoireBook pages="cover" />}
          {shown.map((n, k) => {
            const img = project.images[n];
            // petites qui se suivent : rendues ensemble, en deux colonnes, par la première de la série
            if (petite(n) && k > 0 && petite(shown[k - 1])) return null;
            const serie: number[] = [];
            for (let j = k; petite(n) && j < shown.length && petite(shown[j]); j++) serie.push(shown[j]);
            return (
              <Fragment key={img.src}>
                {(() => {
                  const j = text?.jeux?.find((x) => x.planche === fileOf(n));
                  return j ? (
                    <div id={ancreJeu(j)} className="grid scroll-mt-24 justify-items-center gap-6 py-24 text-foreground sm:py-40">
                      {picto(j, "h-32 sm:h-40")}
                      <h3 className="text-2xl font-bold lowercase tracking-tight sm:text-3xl">{j.titre}</h3>
                    </div>
                  ) : null;
                })()}
                {boucleApres1 && k === 1 && project.boucle && (
                  <figure>
                    <BoucleVideo video={project.boucle} label={`${project.title} ${tr("en démonstration")}`} />
                  </figure>
                )}
                {/* LudiLove : les composants puis la charte en mouvement, juste avant les planches de la charte. */}
                {project.slug === "ludilove" && img.src.endsWith("/ludilove/04.webp") && (
                  <figure>
                    <LudiloveUiBento />
                    <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">
                      {tr("les écrans principaux")}
                    </figcaption>
                  </figure>
                )}
                {project.slug === "ludilove" && img.src.endsWith("/ludilove/04.webp") && (
                  <figure>
                    <LudiloveBento />
                    <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">
                      {tr("la charte en mouvement")}
                    </figcaption>
                  </figure>
                )}
                {/* Points de vue : la charte en mouvement, juste avant la planche du logo. */}
                {project.slug === "points-de-vue" && img.src.endsWith("/points-de-vue/04.webp") && (
                  <figure>
                    <PointsDeVueBento />
                    <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">
                      {tr("la charte en mouvement")}
                    </figcaption>
                  </figure>
                )}
                {serie.length ? (
                  <div className="grid items-start gap-x-10 gap-y-16 sm:grid-cols-2 sm:gap-y-24">
                    {serie.map((m) => figure(m, true))}
                  </div>
                ) : (
                  figure(n)
                )}
              </Fragment>
            );
          })}

          {/* Image très large : à la fin, en bande qui défile en boucle (deux copies bout à bout). */}
          {(() => {
            const n = text?.defile ? project.images.findIndex((i) => i.src.endsWith(`/${text.defile}`)) : -1;
            if (n < 0) return null;
            const src = asset(project.images[n].src);
            return (
              // min-w-0 : sans lui la bande (deux fois la largeur de l'image) élargit toute la colonne
              <figure className="min-w-0">
                <div className="overflow-hidden">
                  <div className="defile flex w-max">
                    {[0, 1].map((c) => (
                      // eslint-disable-next-line @next/next/no-img-element -- bande animée, deux copies
                      <img key={c} src={src} alt={c ? "" : (text?.captions[n] ?? project.title)} aria-hidden={c ? true : undefined} data-no-zoom className="h-[min(60vh,576px)] w-auto max-w-none" />
                    ))}
                  </div>
                </div>
                {text?.captions[n] && (
                  <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">{text.captions[n]}</figcaption>
                )}
              </figure>
            );
          })()}

          {text?.texte?.map((partie) => (
            <section key={partie.titre} className="grid max-w-prose gap-3 border-t pt-4 text-lg leading-relaxed">
              <h2 className="mb-2 text-2xl font-bold tracking-tight sm:text-3xl">{partie.titre}</h2>
              {texteBlocs(partie.blocs)}
            </section>
          ))}

          {/* Dans la colonne des images : la section va jusqu'en bas et le texte ne se décolle jamais. */}
          {!memoire && nextLink}
        </div>
      </section>

      {memoire && (
        <section aria-label={tr("Le mémoire")} className="mt-20">
          <MemoireBook pages="rest" />
          {nextLink}
        </section>
      )}
    </main>
  );
}

// Blocs du texte long (ProjectText.texte) : les lignes « - » qui se suivent forment une liste.
function texteBlocs(blocs: string[]) {
  const out: ReactNode[] = [];
  for (let i = 0; i < blocs.length; i++) {
    const b = blocs[i];
    if (b.startsWith("- ")) {
      const items: string[] = [];
      while (blocs[i]?.startsWith("- ")) items.push(blocs[i++].slice(2));
      i--;
      out.push(
        <ul key={i} className="list-disc space-y-1 pl-5">
          {items.map((t) => <li key={t}>{t}</li>)}
        </ul>
      );
    } else if (b.startsWith("![")) {
      const [, alt, src] = b.match(/^!\[(.*)\]\((.*)\)$/) ?? [];
      out.push(
        <figure key={i} className="my-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset(src)} alt={alt} loading="lazy" className="h-auto w-full" />
          <figcaption className="mt-3 font-mono text-[13px] leading-relaxed text-muted-foreground">{alt.toLowerCase()}</figcaption>
        </figure>
      );
    } else if (b.startsWith("### ")) out.push(<h4 key={i} className="mt-2 font-semibold">{b.slice(4)}</h4>);
    else if (b.startsWith("## ")) out.push(<h3 key={i} className="mt-4 text-xl font-bold tracking-tight">{b.slice(3)}</h3>);
    else if (b.startsWith("> ")) out.push(<blockquote key={i} className="border-l-2 pl-4 italic text-muted-foreground">{b.slice(2)}</blockquote>);
    else if (b.startsWith("? ")) out.push(<p key={i} className="font-semibold">{b.slice(2)}</p>);
    else out.push(<p key={i}>{b}</p>);
  }
  return out;
}
