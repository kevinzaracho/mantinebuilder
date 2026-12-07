import { useEffect } from "react";
import { applyHead } from "../lib/head";
import { messages } from "../i18n/messages";
import type { Lang } from "../i18n/language";
import { Header } from "../components/Header";
import { Hero } from "../sections/Hero";
import { Features } from "../sections/Features";
import { Steps } from "../sections/Steps";
import { Pricing } from "../sections/Pricing";
import { Faq } from "../sections/Faq";
import { Footer } from "../sections/Footer";

interface LandingPageProps {
  lang: Lang;
  pathname: string;
}

export function LandingPage({ lang, pathname }: LandingPageProps) {
  const copy = messages[lang];

  useEffect(() => {
    applyHead(lang, pathname);
  }, [lang, pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        {copy.nav.skip}
      </a>
      <Header lang={lang} copy={copy.nav} />
      <main id="main">
        <Hero copy={copy.hero} />
        <Features copy={copy.features} />
        <Steps copy={copy.how} />
        <Pricing copy={copy.pricing} />
        <Faq copy={copy.faq} />
      </main>
      <Footer copy={copy.footer} cta={copy.cta} nav={copy.nav} />
    </>
  );
}
