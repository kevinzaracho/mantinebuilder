import { messages } from "../i18n/messages";
import type { Lang } from "../i18n/language";

/** Origin of the landing page, for canonical and alternate links. */
const SITE_ORIGIN = "https://example.com";

const ALTERNATE_PATHS: Record<Lang, string> = { en: "/", es: "/es" };

/**
 * Sets the document language, title, description, Open Graph and the canonical and alternate
 * links for a language. The static index.html carries the English tags for crawlers that do not
 * run scripts; this keeps the tags right once the page is running.
 */
export function applyHead(lang: Lang, pathname: string): void {
  const copy = messages[lang].meta;
  document.documentElement.lang = lang;
  document.title = copy.title;

  setMeta('meta[name="description"]', { name: "description" }, copy.description);
  setMeta('meta[property="og:title"]', { property: "og:title" }, copy.title);
  setMeta('meta[property="og:description"]', { property: "og:description" }, copy.description);
  setMeta('meta[property="og:locale"]', { property: "og:locale" }, copy.ogLocale);
  setMeta('meta[name="twitter:title"]', { name: "twitter:title" }, copy.title);
  setMeta('meta[name="twitter:description"]', { name: "twitter:description" }, copy.description);

  const canonicalPath = pathname === "/review" ? "/" : pathname;
  setLink("canonical", `${SITE_ORIGIN}${canonicalPath === "/es" ? "/es" : "/"}`);
  for (const alternate of Object.keys(ALTERNATE_PATHS) as Lang[]) {
    setAlternate(alternate, `${SITE_ORIGIN}${ALTERNATE_PATHS[alternate]}`);
  }
  setAlternate("x-default", `${SITE_ORIGIN}/`);
}

function setMeta(selector: string, attributes: Record<string, string>, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, value);
    }
    document.head.appendChild(element);
  }
  element.content = content;
}

function setLink(rel: string, href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement("link");
    element.rel = rel;
    document.head.appendChild(element);
  }
  element.href = href;
}

function setAlternate(hreflang: string, href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>(
    `link[rel="alternate"][hreflang="${hreflang}"]`,
  );
  if (!element) {
    element = document.createElement("link");
    element.rel = "alternate";
    element.hreflang = hreflang;
    document.head.appendChild(element);
  }
  element.href = href;
}
