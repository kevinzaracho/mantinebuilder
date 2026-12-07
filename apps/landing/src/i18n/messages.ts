import type { Lang } from "./language";

/**
 * All landing copy. Spanish is rioplatense ("vos"). The Spanish object is typed against the English
 * one, so a key missing in either language fails the type check.
 */

const en = {
  meta: {
    title: "Mantine Builder: design Mantine UI with AI, together, and ship the code",
    description:
      "Mantine Builder is the visual workspace for Mantine. Claude builds pages and themes with your design system, your team edits together, and you export clean React and Mantine code. Free to start.",
    ogLocale: "en_US",
  },
  nav: {
    features: "Features",
    how: "How it works",
    pricing: "Pricing",
    faq: "FAQ",
    open: "Open Mantine Builder",
    skip: "Skip to content",
    languageLabel: "Language",
  },
  hero: {
    badge: "v5: AI, shared projects and code export",
    title: "Build Mantine interfaces with AI, together, and ship the code.",
    lead: "Describe a page or a theme and Claude builds it with your design system, using real Mantine components. Invite your team to edit with you, live. When it is ready, export clean React and Mantine code or a runnable Vite app.",
    primary: "Start free",
    secondary: "See how it works",
    note: "Free to start. No credit card.",
    mock: {
      label: "Mantine Builder page editor with a pricing section and an AI request",
      title: "Coffee subscription · Home",
      eyebrow: "Fresh roasts, every Friday",
      headline: "Great coffee, delivered warm.",
      cta: "Start my subscription",
      prompt: "Make this a 3-tier pricing section",
      reply: "Added a pricing section with three plans and the middle one highlighted.",
      undo: "Undo this step",
    },
  },
  features: {
    title: "Everything from first sketch to shipped code",
    lead: "Mantine Builder keeps the theme, the pages and the code in one place, so what you see is what you ship.",
    items: [
      {
        title: "AI that builds with your design system",
        body: "Claude adds sections, edits props and writes copy, using the components and the theme you already have. Each AI run is one undo step.",
      },
      {
        title: "Shared projects",
        body: "Invite teammates by email as editors or viewers. Viewers read the work without changing it. Owners manage roles and invitations from one dialog.",
      },
      {
        title: "Code you can ship",
        body: "Export a page as clean React and Mantine TSX, a theme as createTheme(...), or the whole project as a runnable Vite app, as a zip or in StackBlitz.",
      },
      {
        title: "Fast, and cheap to run",
        body: "The editor is a static app. The API is a Cloudflare Worker with D1 and R2, so you can self-host the whole stack on Cloudflare's free tier.",
      },
    ],
  },
  how: {
    title: "From an idea to a page in three steps",
    steps: [
      {
        title: "Describe it",
        body: "Start from a prompt, a template or a blank page. Ask for a SaaS landing for a coffee subscription, warm and minimal.",
      },
      {
        title: "Refine it",
        body: "Select a section and ask Claude for more. Tune props in the inspector, or set colors, fonts and spacing in the theme editor with a live preview.",
      },
      {
        title: "Ship it",
        body: "Invite your team, then export React and Mantine code or a runnable Vite app.",
      },
    ],
  },
  pricing: {
    title: "Start free. Upgrade when you need more.",
    lead: "Pro is coming soon. Join the waitlist and we will tell you when it opens.",
    free: {
      name: "Free",
      price: "$0",
      period: "forever",
      description: "Everything you need to design your first system.",
      items: ["3 projects", "3 collaborators per project", "60 AI requests per day", "Code export"],
      cta: "Start free",
    },
    pro: {
      name: "Pro",
      badge: "Coming soon",
      price: "Soon",
      period: "",
      description: "For teams that ship every week.",
      items: [
        "Unlimited projects",
        "25 collaborators per project",
        "1,000 AI requests per day",
        "Everything in Free",
      ],
      cta: "Join the waitlist",
    },
    waitlist: {
      heading: "Get an email when Pro opens",
      emailLabel: "Email",
      submit: "Join the waitlist",
      joined: "You are on the list. We will write when Pro opens.",
      invalid: "Enter a valid email address.",
      failed: "We could not save your email. Try again in a moment.",
    },
    limitsNote:
      "Limits are the numbers in your plan. Your plan page in the app always shows the current ones.",
  },
  faq: {
    title: "Questions",
    items: [
      {
        q: "Is it free?",
        a: "Yes. The Free plan has 3 projects, 3 collaborators per project and 60 AI requests per day. Pro is coming soon.",
      },
      {
        q: "Which AI does Mantine Builder use?",
        a: "Claude. Requests go through our server, so your browser never holds an API key. Each plan has a daily request limit.",
      },
      {
        q: "Do I need to know Mantine?",
        a: "No, but the output is Mantine. Mantine Builder uses real Mantine components, so the code you export runs in a Mantine app.",
      },
      {
        q: "Can I self-host it?",
        a: "Yes. The API runs as a Cloudflare Worker with D1 and R2, and the apps are static files. The self-hosting guide in the docs covers the steps.",
      },
      {
        q: "Who can see my projects?",
        a: "Only the owner and the people you invite. Viewers can read a project, editors can change it, and only the owner can change roles or delete it.",
      },
      {
        q: "Can my team edit at the same time?",
        a: "Yes. Changes show up for everyone in the project right away, and you can see who is on the page with you. If your connection drops, the page shows the last saved version until it comes back.",
      },
      {
        q: "Can I try it without an account?",
        a: "Yes. You can design as a guest, and local projects stay in your browser. Sharing and AI need an account.",
      },
    ],
  },
  cta: {
    title: "Stop wiring UI by hand.",
    body: "Free to start. Build the page, invite your team and export the code.",
    button: "Start free",
  },
  footer: {
    product: "Product",
    docs: "Documentation",
    legal: "Legal",
    terms: "Terms",
    privacy: "Privacy",
    open: "Open the app",
    rights: "All rights reserved.",
  },
  review: {
    title: "How was your experience?",
    lead: "One tap helps us make Mantine Builder better.",
    gold: "Found gold",
    happy: "Happy",
    meh: "Meh",
    sad: "Not for me",
    thanks: "Thanks for your feedback.",
    error: "We could not send your answer. Try again.",
    back: "Back to Mantine Builder",
  },
};

export type Messages = typeof en;

const es: Messages = {
  meta: {
    title: "Mantine Builder: diseñá UI con Mantine con IA, en equipo, y llevate el código",
    description:
      "Mantine Builder es el espacio visual para Mantine. Claude arma páginas y temas con tu design system, tu equipo edita junto con vos y exportás código limpio de React y Mantine. Empezar es gratis.",
    ogLocale: "es_AR",
  },
  nav: {
    features: "Funciones",
    how: "Cómo funciona",
    pricing: "Precios",
    faq: "Preguntas",
    open: "Abrir Mantine Builder",
    skip: "Ir al contenido",
    languageLabel: "Idioma",
  },
  hero: {
    badge: "v5: IA, proyectos compartidos y exportación de código",
    title: "Diseñá interfaces con Mantine con IA, en equipo, y llevate el código.",
    lead: "Describí una página o un tema y Claude la arma con tu design system, usando componentes reales de Mantine. Invitá a tu equipo a editar con vos, en vivo. Cuando está lista, exportás código limpio de React y Mantine o una app de Vite lista para correr.",
    primary: "Empezar gratis",
    secondary: "Ver cómo funciona",
    note: "Gratis para empezar. Sin tarjeta.",
    mock: {
      label: "Editor de Mantine Builder con una sección de precios y un pedido a la IA",
      title: "Suscripción de café · Inicio",
      eyebrow: "Tuestes frescos, todos los viernes",
      headline: "Buen café, entregado calentito.",
      cta: "Empezar mi suscripción",
      prompt: "Convertí esto en una sección de precios con 3 planes",
      reply: "Agregué una sección de precios con tres planes y el del medio destacado.",
      undo: "Deshacer este paso",
    },
  },
  features: {
    title: "Todo, desde el boceto hasta el código listo",
    lead: "Mantine Builder tiene el tema, las páginas y el código en el mismo lugar, así que lo que ves es lo que publicás.",
    items: [
      {
        title: "IA que construye con tu design system",
        body: "Claude agrega secciones, edita props y escribe textos usando los componentes y el tema que ya tenés. Cada corrida de la IA es un solo paso para deshacer.",
      },
      {
        title: "Proyectos compartidos",
        body: "Invitá a tu equipo por email como editores o lectores. Los lectores ven el trabajo sin cambiarlo. El dueño administra roles e invitaciones desde un solo diálogo.",
      },
      {
        title: "Código listo para publicar",
        body: "Exportá una página como TSX limpio de React y Mantine, un tema como createTheme(...), o el proyecto entero como app de Vite lista para correr, en zip o en StackBlitz.",
      },
      {
        title: "Rápido y barato de correr",
        body: "El editor es una app estática. La API es un Worker de Cloudflare con D1 y R2, así que podés hostear todo el stack en el plan gratuito de Cloudflare.",
      },
    ],
  },
  how: {
    title: "De la idea a la página en tres pasos",
    steps: [
      {
        title: "Describilo",
        body: "Empezá con un prompt, una plantilla o una página en blanco. Pedí una landing de SaaS para una suscripción de café, cálida y minimalista.",
      },
      {
        title: "Afinalo",
        body: "Elegí una sección y pedile más a Claude. Ajustá las props en el inspector, o definí colores, tipografías y espaciado en el editor de temas con vista previa en vivo.",
      },
      {
        title: "Publicalo",
        body: "Invitá a tu equipo y exportá el código de React y Mantine o una app de Vite lista para correr.",
      },
    ],
  },
  pricing: {
    title: "Empezá gratis. Pasate a Pro cuando lo necesites.",
    lead: "Pro llega pronto. Anotate en la lista de espera y te avisamos cuando abra.",
    free: {
      name: "Gratis",
      price: "$0",
      period: "para siempre",
      description: "Todo lo que necesitás para diseñar tu primer sistema.",
      items: [
        "3 proyectos",
        "3 colaboradores por proyecto",
        "60 consultas de IA por día",
        "Exportación de código",
      ],
      cta: "Empezar gratis",
    },
    pro: {
      name: "Pro",
      badge: "Próximamente",
      price: "Pronto",
      period: "",
      description: "Para equipos que publican cada semana.",
      items: [
        "Proyectos ilimitados",
        "25 colaboradores por proyecto",
        "1.000 consultas de IA por día",
        "Todo lo del plan Gratis",
      ],
      cta: "Anotarme en la lista",
    },
    waitlist: {
      heading: "Recibí un email cuando abra Pro",
      emailLabel: "Email",
      submit: "Anotarme en la lista",
      joined: "Listo, ya estás anotado. Te escribimos cuando abra Pro.",
      invalid: "Escribí un email válido.",
      failed: "No pudimos guardar tu email. Probá de nuevo en un rato.",
    },
    limitsNote:
      "Los límites son los números de tu plan. La página de plan dentro de la app muestra siempre los actuales.",
  },
  faq: {
    title: "Preguntas frecuentes",
    items: [
      {
        q: "¿Es gratis?",
        a: "Sí. El plan Gratis tiene 3 proyectos, 3 colaboradores por proyecto y 60 consultas de IA por día. Pro llega pronto.",
      },
      {
        q: "¿Qué IA usa Mantine Builder?",
        a: "Claude. Las consultas pasan por nuestro servidor, así que tu navegador nunca tiene una API key. Cada plan tiene un límite diario de consultas.",
      },
      {
        q: "¿Necesito saber Mantine?",
        a: "No, pero la salida es Mantine. Mantine Builder usa componentes reales de Mantine, así que el código que exportás corre en una app de Mantine.",
      },
      {
        q: "¿Puedo hostearlo yo mismo?",
        a: "Sí. La API corre como Worker de Cloudflare con D1 y R2, y las apps son archivos estáticos. La guía de self-hosting de la documentación explica los pasos.",
      },
      {
        q: "¿Quién puede ver mis proyectos?",
        a: "Solo el dueño y las personas que invitás. Los lectores ven el proyecto, los editores lo cambian, y solo el dueño cambia roles o lo borra.",
      },
      {
        q: "¿Puede editar mi equipo al mismo tiempo?",
        a: "Sí. Los cambios aparecen al instante para todos los que están en el proyecto, y ves quién está en la página con vos. Si se corta la conexión, la página muestra la última versión guardada hasta que vuelva.",
      },
      {
        q: "¿Puedo probarlo sin cuenta?",
        a: "Sí. Podés diseñar como invitado y los proyectos locales quedan en tu navegador. Compartir y la IA necesitan una cuenta.",
      },
    ],
  },
  cta: {
    title: "Dejá de armar la UI a mano.",
    body: "Gratis para empezar. Armá la página, invitá a tu equipo y exportá el código.",
    button: "Empezar gratis",
  },
  footer: {
    product: "Producto",
    docs: "Documentación",
    legal: "Legal",
    terms: "Términos",
    privacy: "Privacidad",
    open: "Abrir la app",
    rights: "Todos los derechos reservados.",
  },
  review: {
    title: "¿Cómo fue tu experiencia?",
    lead: "Un toque nos ayuda a mejorar Mantine Builder.",
    gold: "¡Encontré oro!",
    happy: "Contento",
    meh: "Meh",
    sad: "No es para mí",
    thanks: "Gracias por tu opinión.",
    error: "No pudimos enviar tu respuesta. Probá de nuevo.",
    back: "Volver a Mantine Builder",
  },
};

export const messages: Record<Lang, Messages> = { en, es };
