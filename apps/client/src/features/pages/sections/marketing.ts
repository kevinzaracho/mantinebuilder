/**
 * Marketing sections: heroes, logos, features, stats, pricing, testimonials, FAQ, CTA and team.
 * Copy is bilingual; es is rioplatense ("vos").
 */

import { Icon, L, N, type SectionDraft } from "./build";
import type { SectionTemplate } from "./types";

function feature(icon: string, title: string, titleEs: string, text: string, textEs: string) {
  return N("Stack", { gap: "sm" }, [
    N("ThemeIcon", { size: "xl", radius: "md", variant: "light", color: "blue" }, [Icon(icon)]),
    N("Text", { fw: 600, children: L(title, titleEs) }),
    N("Text", { size: "sm", c: "dimmed", children: L(text, textEs) }),
  ]);
}

function tier(options: {
  name: [string, string];
  price: string;
  period: [string, string];
  features: [string, string][];
  cta: [string, string];
  highlighted?: boolean;
}): SectionDraft {
  const { name, price, period, features, cta, highlighted = false } = options;
  return N(
    "Card",
    {
      padding: "xl",
      radius: "md",
      withBorder: true,
      shadow: highlighted ? "lg" : undefined,
      style: highlighted ? { borderColor: "var(--mantine-color-blue-6)" } : undefined,
    },
    [
      N("Stack", { gap: "lg" }, [
        N("Group", { justify: "space-between", wrap: "nowrap" }, [
          N("Text", { fw: 600, size: "lg", children: L(name[0], name[1]) }),
          ...(highlighted
            ? [
                N("Badge", {
                  variant: "light",
                  color: "blue",
                  children: L("Most popular", "Más elegido"),
                }),
              ]
            : []),
        ]),
        N("Group", { align: "baseline", gap: 4 }, [
          N("Title", { order: 2, children: price }),
          N("Text", { c: "dimmed", size: "sm", children: L(period[0], period[1]) }),
        ]),
        N(
          "Stack",
          { gap: "xs" },
          features.map(([text, textEs]) =>
            N("Group", { gap: "xs", wrap: "nowrap", align: "flex-start" }, [
              Icon("IconCheck", { color: "var(--mantine-color-teal-6)", size: "1rem" }),
              N("Text", { size: "sm", children: L(text, textEs) }),
            ]),
          ),
        ),
        N("Button", {
          fullWidth: true,
          variant: highlighted ? "filled" : "default",
          radius: "md",
          children: L(cta[0], cta[1]),
        }),
      ]),
    ],
  );
}

const heroCentered: SectionTemplate = {
  id: "hero-centered",
  category: "marketing",
  name: L("Hero, centered", "Hero centrado"),
  description: L(
    "Headline, subcopy and two calls to action",
    "Título, subtítulo y dos llamados a la acción",
  ),
  icon: "IconLayoutAlignCenter",
  draft: N("Box", { py: 80, px: "md" }, [
    N("Container", { size: "md" }, [
      N("Stack", { align: "center", gap: "lg" }, [
        N("Badge", {
          variant: "light",
          size: "lg",
          radius: "xl",
          leftSection: Icon("IconSparkles", { size: "0.875rem" }),
          children: L("New: AI that builds with your theme", "Nuevo: IA que arma con tu tema"),
        }),
        N("Title", {
          order: 1,
          ta: "center",
          maw: 720,
          children: L(
            "Build pages that look like your brand",
            "Armá páginas que se ven como tu marca",
          ),
        }),
        N("Text", {
          size: "lg",
          c: "dimmed",
          ta: "center",
          maw: 560,
          children: L(
            "Drag components onto the canvas, tune them with the inspector and export clean React code when you are ready.",
            "Arrastrá componentes al lienzo, ajustalos desde el inspector y exportá código React limpio cuando quieras.",
          ),
        }),
        N("Group", { justify: "center", gap: "sm" }, [
          N("Button", {
            size: "lg",
            radius: "md",
            rightSection: Icon("IconArrowRight", { size: "1rem" }),
            children: L("Start free", "Empezá gratis"),
          }),
          N("Button", {
            size: "lg",
            radius: "md",
            variant: "default",
            children: L("See a demo", "Ver una demo"),
          }),
        ]),
      ]),
    ]),
  ]),
};

const heroSplit: SectionTemplate = {
  id: "hero-split",
  category: "marketing",
  name: L("Hero, split", "Hero dividido"),
  description: L(
    "Copy on the left, product preview on the right",
    "Texto a la izquierda, vista del producto a la derecha",
  ),
  icon: "IconLayoutColumns",
  draft: N("Box", { py: 60, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Grid", { gap: "xl", align: "center" }, [
        N("GridCol", { span: { base: 12, md: 6 } }, [
          N("Stack", { gap: "md" }, [
            N("Badge", {
              variant: "dot",
              color: "blue",
              size: "lg",
              children: L("For product teams", "Para equipos de producto"),
            }),
            N("Title", {
              order: 1,
              children: L(
                "Ship the interface, not the boilerplate",
                "Lanzá la interfaz, no el boilerplate",
              ),
            }),
            N("Text", {
              size: "lg",
              c: "dimmed",
              children: L(
                "Design with real components, collaborate live and hand developers code that runs as is.",
                "Diseñá con componentes reales, colaborá en vivo y entregá a los devs código que anda tal cual.",
              ),
            }),
            N("Group", { gap: "sm" }, [
              N("Button", {
                size: "md",
                radius: "md",
                children: L("Create a page", "Crear una página"),
              }),
              N("Button", {
                size: "md",
                radius: "md",
                variant: "subtle",
                children: L("Read the docs", "Leer la documentación"),
              }),
            ]),
          ]),
        ]),
        N("GridCol", { span: { base: 12, md: 6 } }, [
          N("Paper", { withBorder: true, radius: "lg", p: "xl", shadow: "md" }, [
            N("Stack", { gap: "md" }, [
              N("Group", { gap: "sm" }, [
                N("ThemeIcon", { size: "lg", radius: "md", variant: "light", color: "blue" }, [
                  Icon("IconLayoutDashboard"),
                ]),
                N("Stack", { gap: 0 }, [
                  N("Text", {
                    fw: 600,
                    children: L("Launch checklist", "Checklist de lanzamiento"),
                  }),
                  N("Text", {
                    size: "xs",
                    c: "dimmed",
                    children: L("3 of 4 done", "3 de 4 listos"),
                  }),
                ]),
              ]),
              N("Progress", { value: 75, size: "sm", radius: "xl" }),
              N("Stack", { gap: "xs" }, [
                N("Group", { gap: "xs" }, [
                  Icon("IconCircleCheck", { color: "var(--mantine-color-teal-6)" }),
                  N("Text", { size: "sm", children: L("Hero and pricing", "Hero y precios") }),
                ]),
                N("Group", { gap: "xs" }, [
                  Icon("IconCircleCheck", { color: "var(--mantine-color-teal-6)" }),
                  N("Text", {
                    size: "sm",
                    children: L("Team invitations", "Invitaciones al equipo"),
                  }),
                ]),
                N("Group", { gap: "xs" }, [
                  Icon("IconCircleDashed", { color: "var(--mantine-color-dimmed)" }),
                  N("Text", {
                    size: "sm",
                    c: "dimmed",
                    children: L("Export to code", "Exportar a código"),
                  }),
                ]),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
  ]),
};

const heroDark: SectionTemplate = {
  id: "hero-dark",
  category: "marketing",
  name: L("Hero, dark", "Hero oscuro"),
  description: L(
    "High-contrast banner on a dark background",
    "Banner de alto contraste sobre fondo oscuro",
  ),
  icon: "IconMoon",
  draft: N("Box", { bg: "dark.8", py: 80, px: "md" }, [
    N("Container", { size: "md" }, [
      N("Stack", { align: "center", gap: "lg" }, [
        N("Text", {
          size: "sm",
          fw: 600,
          tt: "uppercase",
          lts: 1.5,
          c: "blue.3",
          children: L("Changelog · v5", "Novedades · v5"),
        }),
        N("Title", {
          order: 1,
          ta: "center",
          c: "white",
          children: L(
            "Themes, pages and teammates in one place",
            "Temas, páginas y equipo en un solo lugar",
          ),
        }),
        N("Text", {
          size: "lg",
          ta: "center",
          c: "gray.4",
          maw: 580,
          children: L(
            "Everything your team needs to design, review and ship, with live presence and undo that works for everyone.",
            "Todo lo que tu equipo necesita para diseñar, revisar y lanzar, con presencia en vivo y deshacer que funciona para todos.",
          ),
        }),
        N("Group", { justify: "center", gap: "sm" }, [
          N("Button", {
            size: "lg",
            color: "blue",
            radius: "md",
            children: L("Try it now", "Probalo ahora"),
          }),
          N("Button", {
            size: "lg",
            variant: "outline",
            color: "gray.4",
            radius: "md",
            children: L("View changes", "Ver cambios"),
          }),
        ]),
      ]),
    ]),
  ]),
};

const logosCloud: SectionTemplate = {
  id: "logos-cloud",
  category: "marketing",
  name: L("Logo cloud", "Nube de logos"),
  description: L(
    "A row of customer names to build trust",
    "Una fila de clientes para generar confianza",
  ),
  icon: "IconBuildingSkyscraper",
  draft: N("Box", { py: 48, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { align: "center", gap: "xl" }, [
        N("Text", {
          size: "xs",
          c: "dimmed",
          fw: 600,
          tt: "uppercase",
          lts: 1,
          children: L("Trusted by teams at", "Confían en nosotros equipos de"),
        }),
        N("Group", { justify: "space-around", gap: "xl", wrap: "wrap" }, [
          N("Text", { fz: 22, fw: 800, c: "dimmed", children: "Acme" }),
          N("Text", { fz: 22, fw: 800, c: "dimmed", children: "Globex" }),
          N("Text", { fz: 22, fw: 800, c: "dimmed", children: "Umbrella" }),
          N("Text", { fz: 22, fw: 800, c: "dimmed", children: "Stark" }),
          N("Text", { fz: 22, fw: 800, c: "dimmed", children: "Wayne" }),
        ]),
      ]),
    ]),
  ]),
};

const featuresGrid: SectionTemplate = {
  id: "features-grid",
  category: "marketing",
  name: L("Features grid", "Grilla de funcionalidades"),
  description: L(
    "Six features in a responsive grid",
    "Seis funcionalidades en una grilla responsive",
  ),
  icon: "IconLayoutGrid",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: "xl" }, [
        N("Stack", { align: "center", gap: "xs" }, [
          N("Title", {
            order: 2,
            ta: "center",
            children: L("Everything in one editor", "Todo en un solo editor"),
          }),
          N("Text", {
            c: "dimmed",
            ta: "center",
            maw: 560,
            children: L(
              "Built for designers and developers who want to move fast without losing control.",
              "Pensado para diseñadores y devs que quieren ir rápido sin perder el control.",
            ),
          }),
        ]),
        N("SimpleGrid", { cols: { base: 1, sm: 2, md: 3 }, spacing: "xl", verticalSpacing: "xl" }, [
          feature(
            "IconBolt",
            "Fast by default",
            "Rápido por defecto",
            "Pages render in milliseconds, even with hundreds of components.",
            "Las páginas se ven en milisegundos, incluso con cientos de componentes.",
          ),
          feature(
            "IconShieldCheck",
            "Accessible from day one",
            "Accesible desde el día uno",
            "Keyboard navigation, focus rings and labels are part of every component.",
            "La navegación por teclado, el foco visible y las etiquetas vienen en cada componente.",
          ),
          feature(
            "IconPalette",
            "Built on Mantine",
            "Hecho con Mantine",
            "Use the components and props you already know, with your own theme.",
            "Usá los componentes y props que ya conocés, con tu propio tema.",
          ),
          feature(
            "IconCode",
            "Export real code",
            "Exportá código real",
            "Get clean React and Mantine code for any page, ready to run.",
            "Obtené código React y Mantine limpio de cualquier página, listo para correr.",
          ),
          feature(
            "IconUsers",
            "Work together",
            "Trabajen en equipo",
            "See who is editing, follow cursors and invite people by role.",
            "Mirá quién está editando, seguí los cursores e invitá gente por rol.",
          ),
          feature(
            "IconHistory",
            "Undo that makes sense",
            "Deshacer que tiene sentido",
            "Every change is an undo step, including the ones an AI assistant makes.",
            "Cada cambio es un paso para deshacer, también los que hace el asistente de IA.",
          ),
        ]),
      ]),
    ]),
  ]),
};

const featuresAlternating: SectionTemplate = {
  id: "features-alternating",
  category: "marketing",
  name: L("Features, alternating", "Funcionalidades alternadas"),
  description: L("Two large rows of text and visuals", "Dos filas grandes de texto y visuales"),
  icon: "IconLayoutBoard",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: 80 }, [
        N("Grid", { gap: "xl", align: "center" }, [
          N("GridCol", { span: { base: 12, md: 6 } }, [
            N("Stack", { gap: "sm" }, [
              N("Text", { size: "sm", fw: 600, c: "blue", children: L("Design", "Diseño") }),
              N("Title", {
                order: 2,
                children: L("Drop in real components", "Soltá componentes reales"),
              }),
              N("Text", {
                c: "dimmed",
                children: L(
                  "Pick from every Mantine component, bind their props to your theme and see the result on the canvas instantly.",
                  "Elegí cualquier componente de Mantine, atá sus props a tu tema y mirá el resultado en el lienzo al instante.",
                ),
              }),
            ]),
          ]),
          N("GridCol", { span: { base: 12, md: 6 } }, [
            N("Paper", { radius: "lg", p: "xl", bg: "blue.0", h: 220 }, [
              N("Center", { h: 180 }, [
                Icon("IconLayoutSidebarRightExpand", {
                  size: "5rem",
                  color: "var(--mantine-color-blue-6)",
                }),
              ]),
            ]),
          ]),
        ]),
        N("Grid", { gap: "xl", align: "center" }, [
          N("GridCol", { span: { base: 12, md: 6 }, order: { base: 2, md: 1 } }, [
            N("Paper", { radius: "lg", p: "xl", bg: "grape.0", h: 220 }, [
              N("Center", { h: 180 }, [
                Icon("IconRocket", { size: "5rem", color: "var(--mantine-color-grape-6)" }),
              ]),
            ]),
          ]),
          N("GridCol", { span: { base: 12, md: 6 }, order: { base: 1, md: 2 } }, [
            N("Stack", { gap: "sm" }, [
              N("Text", { size: "sm", fw: 600, c: "grape", children: L("Launch", "Lanzamiento") }),
              N("Title", {
                order: 2,
                children: L("Export when you are ready", "Exportá cuando estés listo"),
              }),
              N("Text", {
                c: "dimmed",
                children: L(
                  "Generate a Vite-ready project or copy the TSX of a single page. Your theme comes along as createTheme().",
                  "Generá un proyecto listo para Vite o copiá el TSX de una sola página. Tu tema viaja como createTheme().",
                ),
              }),
            ]),
          ]),
        ]),
      ]),
    ]),
  ]),
};

const statsCounters: SectionTemplate = {
  id: "stats-counters",
  category: "marketing",
  name: L("Stats", "Estadísticas"),
  description: L("Four numbers that prove your point", "Cuatro números que respaldan tu mensaje"),
  icon: "IconChartBar",
  draft: N("Box", { py: 56, px: "md", bg: "gray.0" }, [
    N("Container", { size: "lg" }, [
      N("SimpleGrid", { cols: { base: 2, md: 4 }, spacing: "xl" }, [
        N("Stack", { align: "center", gap: 4 }, [
          N("Title", { order: 2, children: "12k+" }),
          N("Text", {
            size: "sm",
            c: "dimmed",
            ta: "center",
            children: L("Pages built", "Páginas armadas"),
          }),
        ]),
        N("Stack", { align: "center", gap: 4 }, [
          N("Title", { order: 2, children: "98%" }),
          N("Text", {
            size: "sm",
            c: "dimmed",
            ta: "center",
            children: L("Teams that come back", "Equipos que vuelven"),
          }),
        ]),
        N("Stack", { align: "center", gap: 4 }, [
          N("Title", { order: 2, children: "40+" }),
          N("Text", {
            size: "sm",
            c: "dimmed",
            ta: "center",
            children: L("Components covered", "Componentes cubiertos"),
          }),
        ]),
        N("Stack", { align: "center", gap: 4 }, [
          N("Title", { order: 2, children: "<1s" }),
          N("Text", {
            size: "sm",
            c: "dimmed",
            ta: "center",
            children: L("Typical save time", "Tiempo típico de guardado"),
          }),
        ]),
      ]),
    ]),
  ]),
};

const pricingTiers: SectionTemplate = {
  id: "pricing-tiers",
  category: "marketing",
  name: L("Pricing tiers", "Planes y precios"),
  description: L(
    "Three plans with the middle one highlighted",
    "Tres planes con el del medio destacado",
  ),
  icon: "IconCreditCard",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: "xl" }, [
        N("Stack", { align: "center", gap: "xs" }, [
          N("Title", {
            order: 2,
            ta: "center",
            children: L("Simple, transparent pricing", "Precios simples y claros"),
          }),
          N("Text", {
            c: "dimmed",
            ta: "center",
            children: L(
              "Start free. Upgrade when your team grows.",
              "Empezá gratis. Pasá a un plan pago cuando crezca tu equipo.",
            ),
          }),
        ]),
        N("SimpleGrid", { cols: { base: 1, md: 3 }, spacing: "lg" }, [
          tier({
            name: ["Free", "Gratis"],
            price: "$0",
            period: ["forever", "para siempre"],
            features: [
              ["3 projects", "3 proyectos"],
              ["Unlimited pages", "Páginas ilimitadas"],
              ["Community support", "Soporte de la comunidad"],
            ],
            cta: ["Get started", "Empezar"],
          }),
          tier({
            name: ["Pro", "Pro"],
            price: "$19",
            period: ["per month", "por mes"],
            features: [
              ["Unlimited projects", "Proyectos ilimitados"],
              ["Live collaboration", "Colaboración en vivo"],
              ["Code export", "Exportación de código"],
            ],
            cta: ["Choose Pro", "Elegir Pro"],
            highlighted: true,
          }),
          tier({
            name: ["Team", "Equipo"],
            price: "$49",
            period: ["per month, 5 seats", "por mes, 5 lugares"],
            features: [
              ["Everything in Pro", "Todo lo de Pro"],
              ["Roles for members", "Roles por miembro"],
              ["Priority support", "Soporte prioritario"],
            ],
            cta: ["Talk to us", "Hablemos"],
          }),
        ]),
      ]),
    ]),
  ]),
};

const testimonialsCards: SectionTemplate = {
  id: "testimonials-cards",
  category: "marketing",
  name: L("Testimonials", "Testimonios"),
  description: L("Three quotes with name and role", "Tres citas con nombre y cargo"),
  icon: "IconMessageCircle",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: "xl" }, [
        N("Title", {
          order: 2,
          ta: "center",
          children: L("Loved by product teams", "Queridos por equipos de producto"),
        }),
        N("SimpleGrid", { cols: { base: 1, md: 3 }, spacing: "lg" }, [
          testimonial(
            "Our landing page went from a two-week ticket to a Tuesday afternoon.",
            "Nuestra landing pasó de un ticket de dos semanas a una tarde de martes.",
            "SC",
            ["Sarah Chen", "Sofía Ramírez"],
            ["Head of Marketing", "Jefa de Marketing"],
          ),
          testimonial(
            "The exported code is the first generated code I actually want to keep.",
            "El código exportado es el primero generado que de verdad quiero conservar.",
            "MP",
            ["Marcus Lee", "Martín Pérez"],
            ["Frontend engineer", "Ingeniero frontend"],
          ),
          testimonial(
            "Undo works across the whole team, and that changed how we review designs.",
            "Deshacer funciona para todo el equipo, y eso cambió cómo revisamos los diseños.",
            "LG",
            ["Priya Patel", "Lucía Gómez"],
            ["Product designer", "Diseñadora de producto"],
          ),
        ]),
      ]),
    ]),
  ]),
};

function testimonial(
  quote: string,
  quoteEs: string,
  initials: string,
  name: [string, string],
  role: [string, string],
): SectionDraft {
  return N("Card", { padding: "lg", radius: "md", withBorder: true }, [
    N("Stack", { gap: "md" }, [
      Icon("IconQuote", { size: "1.5rem", color: "var(--mantine-color-blue-6)" }),
      N("Text", { size: "sm", children: L(quote, quoteEs) }),
      N("Group", { gap: "sm" }, [
        N("Avatar", { radius: "xl", color: "blue", children: initials }),
        N("Stack", { gap: 0 }, [
          N("Text", { size: "sm", fw: 600, children: L(name[0], name[1]) }),
          N("Text", { size: "xs", c: "dimmed", children: L(role[0], role[1]) }),
        ]),
      ]),
    ]),
  ]);
}

const faqAccordion: SectionTemplate = {
  id: "faq-accordion",
  category: "marketing",
  name: L("FAQ", "Preguntas frecuentes"),
  description: L("Expandable questions and answers", "Preguntas y respuestas desplegables"),
  icon: "IconHelpCircle",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "md" }, [
      N("Stack", { gap: "lg" }, [
        N("Title", {
          order: 2,
          ta: "center",
          children: L("Frequently asked questions", "Preguntas frecuentes"),
        }),
        N("Accordion", { variant: "separated", radius: "md", defaultValue: "q1" }, [
          faqItem(
            "q1",
            "Is there a free plan?",
            "¿Hay un plan gratis?",
            "Yes. You can build and publish pages on the free plan. Upgrade when you need more projects or collaborators.",
            "Sí. Podés armar y publicar páginas en el plan gratis. Pasate a uno pago cuando necesites más proyectos o colaboradores.",
          ),
          faqItem(
            "q2",
            "Can I export my pages to code?",
            "¿Puedo exportar mis páginas a código?",
            "Yes. Export any page as React and Mantine code, or the whole project as a runnable Vite app.",
            "Sí. Exportá cualquier página como código de React y Mantine, o el proyecto entero como una app de Vite lista para correr.",
          ),
          faqItem(
            "q3",
            "Who can see my project?",
            "¿Quién puede ver mi proyecto?",
            "Only the people you invite. Owners can give editors or viewers access at any time.",
            "Solo las personas que invitás. Los dueños pueden dar acceso de editor o de lector en cualquier momento.",
          ),
        ]),
      ]),
    ]),
  ]),
};

function faqItem(
  value: string,
  question: string,
  questionEs: string,
  answer: string,
  answerEs: string,
): SectionDraft {
  return N("AccordionItem", { value }, [
    N("AccordionControl", { children: L(question, questionEs) }),
    N("AccordionPanel", { children: L(answer, answerEs) }),
  ]);
}

const ctaBanner: SectionTemplate = {
  id: "cta-banner",
  category: "marketing",
  name: L("Call to action", "Llamado a la acción"),
  description: L(
    "Gradient banner with one primary button",
    "Banner con degradé y un botón principal",
  ),
  icon: "IconSpeakerphone",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N(
        "Paper",
        {
          radius: "lg",
          p: { base: "xl", md: 56 },
          c: "white",
          bg: "linear-gradient(135deg, var(--mantine-color-blue-6), var(--mantine-color-cyan-5))",
        },
        [
          N("Group", { justify: "space-between", align: "center", wrap: "wrap", gap: "xl" }, [
            N("Stack", { gap: "xs", maw: 560 }, [
              N("Title", {
                order: 2,
                c: "white",
                children: L(
                  "Ready to build your next page?",
                  "¿Listo para armar tu próxima página?",
                ),
              }),
              N("Text", {
                c: "blue.0",
                children: L(
                  "Start from a template or describe the page and let AI draft the first version.",
                  "Empezá desde una plantilla o describí la página y dejá que la IA arme la primera versión.",
                ),
              }),
            ]),
            N("Button", {
              size: "lg",
              radius: "md",
              color: "dark",
              rightSection: Icon("IconArrowRight", { size: "1rem" }),
              children: L("Create a project", "Crear un proyecto"),
            }),
          ]),
        ],
      ),
    ]),
  ]),
};

const teamGrid: SectionTemplate = {
  id: "team-grid",
  category: "marketing",
  name: L("Team", "Equipo"),
  description: L("Four people with names and roles", "Cuatro personas con nombre y cargo"),
  icon: "IconUsersGroup",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: "xl" }, [
        N("Stack", { align: "center", gap: "xs" }, [
          N("Title", { order: 2, ta: "center", children: L("Meet the team", "Conocé al equipo") }),
          N("Text", {
            c: "dimmed",
            ta: "center",
            children: L("The people behind the product.", "Las personas detrás del producto."),
          }),
        ]),
        N("SimpleGrid", { cols: { base: 2, md: 4 }, spacing: "xl" }, [
          member("AR", ["Alex Rivera", "Alex Rivera"], ["Co-founder, CEO", "Cofundador, CEO"]),
          member("JK", ["Jordan Kim", "Jordan Kim"], ["Co-founder, Design", "Cofundador, Diseño"]),
          member("NS", ["Nadia Silva", "Nadia Silva"], ["Engineering lead", "Líder de ingeniería"]),
          member(
            "TB",
            ["Tomás Bianchi", "Tomás Bianchi"],
            ["Customer success", "Éxito del cliente"],
          ),
        ]),
      ]),
    ]),
  ]),
};

function member(initials: string, name: [string, string], role: [string, string]): SectionDraft {
  return N("Stack", { align: "center", gap: "xs" }, [
    N("Avatar", { size: "xl", radius: "xl", color: "blue", children: initials }),
    N("Text", { fw: 600, children: L(name[0], name[1]) }),
    N("Text", { size: "sm", c: "dimmed", ta: "center", children: L(role[0], role[1]) }),
  ]);
}

export const marketingSections: SectionTemplate[] = [
  heroCentered,
  heroSplit,
  heroDark,
  logosCloud,
  featuresGrid,
  featuresAlternating,
  statsCounters,
  pricingTiers,
  testimonialsCards,
  faqAccordion,
  ctaBanner,
  teamGrid,
];
