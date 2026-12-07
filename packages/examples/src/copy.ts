/**
 * Sample copy for the component gallery, in English and Spanish (rioplatense, "vos").
 *
 * The package has no i18n of its own: the host app wraps the gallery in `ExamplesLocaleProvider`
 * (or passes `locale`). Without a host, the locale comes from `document.documentElement.lang`.
 */

import { createContext, createElement, useContext, type ReactNode } from "react";

export type ExamplesLocale = "en" | "es";

const en = {
  "component.Alert": "Alert",
  "component.Anchor": "Link",
  "component.Avatar": "Avatar",
  "component.Badge": "Badge",
  "component.Button": "Button",
  "component.Checkbox": "Checkbox",
  "component.Chip": "Chip",
  "component.Loader": "Loader",
  "component.NavLink": "Navigation link",
  "component.Notification": "Notification",
  "component.Pagination": "Pagination",
  "component.Radio": "Radio",
  "component.SegmentedControl": "Segmented control",
  "component.Slider": "Slider",
  "component.Stepper": "Stepper",
  "component.Switch": "Switch",
  "component.Tabs": "Tabs",
  "component.Text": "Text",
  "component.TextInput": "Text input",
  "component.Timeline": "Timeline",
  "component.Title": "Title",
  "component.Typography": "Typography",

  "button.default": "Default",
  "button.filled": "Filled",
  "button.gradient": "Gradient",
  "button.light": "Light",
  "button.outline": "Outline",
  "button.subtle": "Subtle",
  "button.transparent": "Transparent",
  "button.white": "White",

  "checkbox.filled": "Filled",
  "checkbox.outline": "Outline",
  "checkbox.unchecked": "Not selected",
  "checkbox.checked": "Selected",

  "switch.notify": "Notify me about updates",
  "switch.darkMode": "Use dark mode",

  "radio.planLabel": "Billing period",
  "radio.planDescription": "You can change this later in settings",
  "radio.monthly": "Monthly",
  "radio.annual": "Annual",
  "radio.oneOff": "One-off",
  "radio.languageLabel": "Preferred language",
  "radio.english": "English",
  "radio.spanish": "Spanish",
  "radio.portuguese": "Portuguese",

  "chip.single": "Design",
  "chip.code": "Code",
  "chip.copy": "Copy",
  "chip.frontend": "Frontend",
  "chip.backend": "Backend",
  "chip.design": "Design",

  "input.nameLabel": "Full name",
  "input.nameDescription": "As it should appear on documents",
  "input.namePlaceholder": "Ada Lovelace",
  "input.emailLabel": "Email",
  "input.emailPlaceholder": "you@example.com",
  "input.notesLabel": "Notes",
  "input.notesPlaceholder": "Optional",

  "anchor.docs": "Read the documentation",
  "anchor.gradient": "Gradient link",

  "stepper.account": "Account",
  "stepper.accountDescription": "Create your profile",
  "stepper.verify": "Verify",
  "stepper.verifyDescription": "Confirm your email",
  "stepper.ready": "Ready",
  "stepper.readyDescription": "Start working",
  "stepper.step1": "Enter your name and the email you use at work.",
  "stepper.step2": "Open the link we sent you to confirm your address.",
  "stepper.step3": "Your workspace is ready. Invite your team when you like.",
  "stepper.completed": "All steps are complete.",
  "stepper.back": "Back",
  "stepper.next": "Next",

  "tabs.overview": "Overview",
  "tabs.activity": "Activity",
  "tabs.settings": "Settings",
  "tabs.overviewText": "A summary of this project.",
  "tabs.activityText": "Recent changes from your team.",
  "tabs.settingsText": "Preferences for this project.",

  "timeline.created": "Project created",
  "timeline.createdText": "You created the project Atlas",
  "timeline.published": "Changes published",
  "timeline.publishedText": "You published three pages",
  "timeline.review": "Review requested",
  "timeline.reviewText": "Ana asked you to review the pricing page",
  "timeline.comment": "New comment",
  "timeline.commentText": "Lucas left a comment on the hero section",

  "alert.body": "A short, helpful message for the person reading it.",
  "alert.default": "Default",
  "alert.filled": "Filled",
  "alert.light": "Light",
  "alert.outline": "Outline",
  "alert.transparent": "Transparent",
  "alert.white": "White",

  "notification.savedTitle": "Saved",
  "notification.savedText": "Your changes are up to date.",
  "notification.failedTitle": "Upload failed",
  "notification.failedText": "Check your connection and try again.",
  "notification.publishedTitle": "Published",
  "notification.publishedText": "Your site is live.",

  "segmented.day": "Day",
  "segmented.week": "Week",
  "segmented.month": "Month",
  "segmented.year": "Year",
  "segmented.preview": "Preview",
  "segmented.code": "Code",
  "segmented.export": "Export",

  "nav.home": "Home",
  "nav.homeDescription": "Overview of your work",
  "nav.projects": "Projects",
  "nav.reports": "Reports",
  "nav.disabled": "Disabled",
  "nav.inbox": "Inbox",
  "nav.inboxDescription": "3 unread messages",
  "nav.subtleActive": "Subtle, active",
  "nav.lightActive": "Light, active",
  "nav.filledActive": "Filled, active",

  "title.heading": "Heading {{level}}",
  "text.xs": "Extra small text",
  "text.sm": "Small text",
  "text.md": "Default text",
  "text.lg": "Large text",
  "text.xl": "Extra large text",
  "text.semibold": "Semibold",
  "text.bold": "Bold",
  "text.italic": "Italic",
  "text.underlined": "Underlined",
  "text.strikethrough": "Strikethrough",
  "text.dimmed": "Dimmed text",
  "text.accent": "Accent text",
  "text.teal": "Teal text",
  "text.uppercase": "Uppercase",
  "text.capitalized": "capitalized text",
  "text.centered": "Centered",
  "text.right": "Aligned to the right",

  "typography.title": "Designing with type",
  "typography.intro":
    "Good typography sets the tone before anyone reads a word. Pick one family for body text, give headings a clear step up in size, and keep lines at a comfortable length.",
  "typography.hierarchy": "Hierarchy",
  "typography.hierarchyText":
    "Each level should look different at a glance. Size does most of the work, weight and spacing do the rest.",
  "typography.quote": "Good typography is easy to read and hard to notice.",
  "typography.listBody": "Body text: 16 px with a line height of 1.5",
  "typography.listHeadings": "Headings: a step up in size and weight",
  "typography.listCode": "Code: a monospace font with clear characters",
  "typography.tableRole": "Role",
  "typography.tableSize": "Size",
  "typography.tableUse": "Use for",
  "typography.tableTitle": "Page title",
  "typography.tableBody": "Paragraph",
  "typography.tableCaption": "Caption",
  "typography.tableTitleUse": "The main heading of a page",
  "typography.tableBodyUse": "Reading text and descriptions",
  "typography.tableCaptionUse": "Notes, labels and metadata",
  "typography.tableSection": "Summary",
  "typography.codeNote": "Set the font once in the theme:",
  "typography.end": "Keep the rhythm consistent and the rest follows.",
} as const;

export type ExamplesCopyKey = keyof typeof en;

const es: Record<ExamplesCopyKey, string> = {
  "component.Alert": "Alerta",
  "component.Anchor": "Enlace",
  "component.Avatar": "Avatar",
  "component.Badge": "Insignia",
  "component.Button": "Botón",
  "component.Checkbox": "Casilla",
  "component.Chip": "Chip",
  "component.Loader": "Cargador",
  "component.NavLink": "Enlace de navegación",
  "component.Notification": "Notificación",
  "component.Pagination": "Paginación",
  "component.Radio": "Opción",
  "component.SegmentedControl": "Control segmentado",
  "component.Slider": "Deslizador",
  "component.Stepper": "Pasos",
  "component.Switch": "Interruptor",
  "component.Tabs": "Pestañas",
  "component.Text": "Texto",
  "component.TextInput": "Campo de texto",
  "component.Timeline": "Línea de tiempo",
  "component.Title": "Título",
  "component.Typography": "Tipografía",

  "button.default": "Por defecto",
  "button.filled": "Relleno",
  "button.gradient": "Degradado",
  "button.light": "Suave",
  "button.outline": "Contorno",
  "button.subtle": "Sutil",
  "button.transparent": "Transparente",
  "button.white": "Blanco",

  "checkbox.filled": "Relleno",
  "checkbox.outline": "Contorno",
  "checkbox.unchecked": "Sin seleccionar",
  "checkbox.checked": "Seleccionado",

  "switch.notify": "Avisarme de las novedades",
  "switch.darkMode": "Usar el modo oscuro",

  "radio.planLabel": "Período de facturación",
  "radio.planDescription": "Podés cambiarlo después en los ajustes",
  "radio.monthly": "Mensual",
  "radio.annual": "Anual",
  "radio.oneOff": "Pago único",
  "radio.languageLabel": "Idioma preferido",
  "radio.english": "Inglés",
  "radio.spanish": "Español",
  "radio.portuguese": "Portugués",

  "chip.single": "Diseño",
  "chip.code": "Código",
  "chip.copy": "Textos",
  "chip.frontend": "Frontend",
  "chip.backend": "Backend",
  "chip.design": "Diseño",

  "input.nameLabel": "Nombre completo",
  "input.nameDescription": "Como debe aparecer en los documentos",
  "input.namePlaceholder": "Ada Lovelace",
  "input.emailLabel": "Correo",
  "input.emailPlaceholder": "vos@ejemplo.com",
  "input.notesLabel": "Notas",
  "input.notesPlaceholder": "Opcional",

  "anchor.docs": "Leer la documentación",
  "anchor.gradient": "Enlace con degradado",

  "stepper.account": "Cuenta",
  "stepper.accountDescription": "Creá tu perfil",
  "stepper.verify": "Verificar",
  "stepper.verifyDescription": "Confirmá tu correo",
  "stepper.ready": "Listo",
  "stepper.readyDescription": "Empezá a trabajar",
  "stepper.step1": "Escribí tu nombre y el correo que usás en el trabajo.",
  "stepper.step2": "Abrí el enlace que te enviamos para confirmar tu dirección.",
  "stepper.step3": "Tu espacio de trabajo está listo. Invitá a tu equipo cuando quieras.",
  "stepper.completed": "Completaste todos los pasos.",
  "stepper.back": "Atrás",
  "stepper.next": "Siguiente",

  "tabs.overview": "Resumen",
  "tabs.activity": "Actividad",
  "tabs.settings": "Ajustes",
  "tabs.overviewText": "Un resumen de este proyecto.",
  "tabs.activityText": "Cambios recientes de tu equipo.",
  "tabs.settingsText": "Preferencias de este proyecto.",

  "timeline.created": "Proyecto creado",
  "timeline.createdText": "Creaste el proyecto Atlas",
  "timeline.published": "Cambios publicados",
  "timeline.publishedText": "Publicaste tres páginas",
  "timeline.review": "Revisión pedida",
  "timeline.reviewText": "Ana te pidió revisar la página de precios",
  "timeline.comment": "Comentario nuevo",
  "timeline.commentText": "Lucas dejó un comentario en la sección principal",

  "alert.body": "Un mensaje breve y útil para quien lo lee.",
  "alert.default": "Por defecto",
  "alert.filled": "Relleno",
  "alert.light": "Suave",
  "alert.outline": "Contorno",
  "alert.transparent": "Transparente",
  "alert.white": "Blanco",

  "notification.savedTitle": "Guardado",
  "notification.savedText": "Tus cambios están al día.",
  "notification.failedTitle": "No se pudo subir",
  "notification.failedText": "Revisá tu conexión e intentalo de nuevo.",
  "notification.publishedTitle": "Publicado",
  "notification.publishedText": "Tu sitio ya está en línea.",

  "segmented.day": "Día",
  "segmented.week": "Semana",
  "segmented.month": "Mes",
  "segmented.year": "Año",
  "segmented.preview": "Vista previa",
  "segmented.code": "Código",
  "segmented.export": "Exportar",

  "nav.home": "Inicio",
  "nav.homeDescription": "Resumen de tu trabajo",
  "nav.projects": "Proyectos",
  "nav.reports": "Reportes",
  "nav.disabled": "Deshabilitado",
  "nav.inbox": "Bandeja",
  "nav.inboxDescription": "3 mensajes sin leer",
  "nav.subtleActive": "Sutil, activo",
  "nav.lightActive": "Suave, activo",
  "nav.filledActive": "Relleno, activo",

  "title.heading": "Título {{level}}",
  "text.xs": "Texto extra chico",
  "text.sm": "Texto chico",
  "text.md": "Texto por defecto",
  "text.lg": "Texto grande",
  "text.xl": "Texto extra grande",
  "text.semibold": "Seminegrita",
  "text.bold": "Negrita",
  "text.italic": "Cursiva",
  "text.underlined": "Subrayado",
  "text.strikethrough": "Tachado",
  "text.dimmed": "Texto atenuado",
  "text.accent": "Texto de acento",
  "text.teal": "Texto verde azulado",
  "text.uppercase": "Mayúsculas",
  "text.capitalized": "texto con inicial en mayúscula",
  "text.centered": "Centrado",
  "text.right": "Alineado a la derecha",

  "typography.title": "Diseñar con tipografía",
  "typography.intro":
    "Una buena tipografía marca el tono antes de que alguien lea una palabra. Elegí una familia para el texto, dale a los títulos un salto claro de tamaño y mantené las líneas en una largura cómoda.",
  "typography.hierarchy": "Jerarquía",
  "typography.hierarchyText":
    "Cada nivel tiene que verse distinto de un vistazo. El tamaño hace la mayor parte del trabajo; el peso y el espacio, el resto.",
  "typography.quote": "Una buena tipografía se lee fácil y casi no se nota.",
  "typography.listBody": "Texto: 16 px con un interlineado de 1.5",
  "typography.listHeadings": "Títulos: un salto de tamaño y de peso",
  "typography.listCode": "Código: una fuente monoespaciada con caracteres claros",
  "typography.tableRole": "Rol",
  "typography.tableSize": "Tamaño",
  "typography.tableUse": "Se usa para",
  "typography.tableTitle": "Título de página",
  "typography.tableBody": "Párrafo",
  "typography.tableCaption": "Pie o leyenda",
  "typography.tableTitleUse": "El título principal de una página",
  "typography.tableBodyUse": "Texto de lectura y descripciones",
  "typography.tableCaptionUse": "Notas, etiquetas y metadatos",
  "typography.tableSection": "Resumen",
  "typography.codeNote": "Definí la fuente una sola vez en el tema:",
  "typography.end": "Mantené el ritmo constante y el resto se acomoda solo.",
};

export const examplesCopy: Record<ExamplesLocale, Record<ExamplesCopyKey, string>> = { en, es };

const LocaleContext = createContext<ExamplesLocale | null>(null);

/** Locale from the document, used when no provider is mounted. Anything Spanish is "es". */
export function detectExamplesLocale(): ExamplesLocale {
  if (typeof document === "undefined") return "en";
  return document.documentElement.lang.toLowerCase().startsWith("es") ? "es" : "en";
}

export function ExamplesLocaleProvider({
  locale,
  children,
}: {
  locale: ExamplesLocale;
  children: ReactNode;
}) {
  return createElement(LocaleContext.Provider, { value: locale }, children);
}

export function useExamplesLocale(): ExamplesLocale {
  return useContext(LocaleContext) ?? detectExamplesLocale();
}

/** Translation function bound to the active locale. `{{name}}` placeholders are filled in. */
export function useExamplesCopy(): (
  key: ExamplesCopyKey,
  values?: Record<string, string | number>,
) => string {
  const locale = useExamplesLocale();
  return (key, values) => {
    let text: string = examplesCopy[locale][key];
    for (const [name, value] of Object.entries(values ?? {})) {
      text = text.replaceAll(`{{${name}}}`, String(value));
    }
    return text;
  };
}

/** Localized relative time, for example "2 hours ago" or "hace 2 horas". */
export function formatRelativeTime(
  locale: ExamplesLocale,
  value: number,
  unit: "minute" | "hour" | "day",
): string {
  return new Intl.RelativeTimeFormat(locale === "es" ? "es" : "en", { numeric: "always" }).format(
    -value,
    unit,
  );
}
