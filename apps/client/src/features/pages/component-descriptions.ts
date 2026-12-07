/**
 * One-line descriptions for the insert panel, in English and Spanish (rioplatense).
 * Components not listed here show only their name and category, so the list stays honest.
 */

export interface ComponentDescription {
  en: string;
  es: string;
}

const componentDescriptions: Readonly<Record<string, ComponentDescription>> = {
  TablerIcon: { en: "An icon from the Tabler set", es: "Un ícono del set de Tabler" },

  // Layout
  AspectRatio: {
    en: "Keeps children at a fixed ratio",
    es: "Mantiene el contenido en una proporción fija",
  },
  Center: { en: "Centers its content both ways", es: "Centra el contenido en los dos ejes" },
  Container: { en: "Limits content width to a size", es: "Limita el ancho del contenido" },
  Flex: { en: "Flexible row or column layout", es: "Diseño flexible en fila o columna" },
  Grid: { en: "Twelve-column responsive grid", es: "Grilla responsive de doce columnas" },
  GridCol: { en: "A column inside a Grid", es: "Una columna dentro de Grid" },
  Group: { en: "Lays children in a row", es: "Acomoda el contenido en una fila" },
  SimpleGrid: {
    en: "Equal columns that wrap by breakpoint",
    es: "Columnas iguales que se acomodan por breakpoint",
  },
  Space: { en: "Empty space of a given size", es: "Espacio vacío de un tamaño dado" },
  Stack: { en: "Lays children in a column", es: "Acomoda el contenido en una columna" },

  // Inputs
  Checkbox: { en: "A single on/off choice", es: "Una opción de sí o no" },
  ColorInput: { en: "Pick or type a color", es: "Elegí o escribí un color" },
  Fieldset: { en: "Groups related fields", es: "Agrupa campos relacionados" },
  FileInput: { en: "Upload a file from the device", es: "Subí un archivo desde el dispositivo" },
  NumberInput: { en: "Numbers with steps and limits", es: "Números con pasos y límites" },
  PasswordInput: {
    en: "Text input that hides its value",
    es: "Campo de texto que oculta lo que escribís",
  },
  Radio: { en: "One option out of several", es: "Una opción entre varias" },
  RangeSlider: { en: "Pick a range of values", es: "Elegí un rango de valores" },
  Rating: { en: "Star rating", es: "Calificación con estrellas" },
  SegmentedControl: { en: "Switch between a few options", es: "Cambiá entre pocas opciones" },
  Slider: { en: "Pick a value on a track", es: "Elegí un valor en una barra" },
  Switch: { en: "A toggle that is on or off", es: "Un interruptor de encendido o apagado" },
  Textarea: { en: "Multi-line text input", es: "Campo de texto de varias líneas" },
  TextInput: { en: "Single-line text input", es: "Campo de texto de una línea" },
  Chip: { en: "A selectable tag", es: "Una etiqueta seleccionable" },
  PinInput: {
    en: "Digits in separate boxes, like a code",
    es: "Dígitos en casillas separadas, como un código",
  },
  NativeSelect: { en: "The browser's own dropdown", es: "El desplegable nativo del navegador" },
  JsonInput: { en: "Edit JSON with validation", es: "Edición de JSON con validación" },

  // Combobox
  Autocomplete: { en: "Text input with suggestions", es: "Campo de texto con sugerencias" },
  MultiSelect: { en: "Pick several options from a list", es: "Elegí varias opciones de una lista" },
  Select: { en: "Pick one option from a list", es: "Elegí una opción de una lista" },
  TagsInput: { en: "Type and add tags", es: "Escribí y agregá etiquetas" },
  Pill: { en: "A small removable label", es: "Una etiqueta chica que se puede quitar" },

  // Buttons
  ActionIcon: { en: "An icon-only button", es: "Un botón solo con ícono" },
  Button: { en: "A clickable action", es: "Una acción para hacer clic" },
  CloseButton: { en: "A small X button", es: "Un botón chico con la X" },
  CopyButton: { en: "Copies a value to the clipboard", es: "Copia un valor al portapapeles" },
  UnstyledButton: { en: "A button with no styles", es: "Un botón sin estilos" },

  // Navigation
  Anchor: { en: "A text link", es: "Un enlace de texto" },
  Breadcrumbs: { en: "Shows where the user is", es: "Muestra en qué parte está el usuario" },
  Burger: { en: "Menu toggle for small screens", es: "Botón de menú para pantallas chicas" },
  NavLink: { en: "A link for side navigation", es: "Un enlace para la navegación lateral" },
  Pagination: { en: "Numbered pages of results", es: "Páginas numeradas de resultados" },
  Stepper: { en: "Steps in a process", es: "Pasos de un proceso" },
  Tabs: { en: "Switch between panels", es: "Cambiá entre paneles" },
  TableOfContents: {
    en: "Links to sections of the page",
    es: "Enlaces a las secciones de la página",
  },

  // Feedback
  Alert: { en: "An important message", es: "Un mensaje importante" },
  Loader: { en: "A spinner for loading", es: "Un spinner de carga" },
  Notification: { en: "A short status message", es: "Un mensaje corto de estado" },
  Progress: { en: "How far along something is", es: "Qué tan avanzado está algo" },
  RingProgress: { en: "Progress as a ring", es: "Progreso en forma de anillo" },
  Skeleton: {
    en: "Placeholder while content loads",
    es: "Placeholder mientras carga el contenido",
  },

  // Overlays
  Drawer: { en: "A panel that slides in from the edge", es: "Un panel que entra desde un borde" },
  HoverCard: { en: "Extra info on hover", es: "Información extra al pasar el mouse" },
  Menu: { en: "A dropdown menu of actions", es: "Un menú desplegable de acciones" },
  Modal: { en: "A dialog over the page", es: "Un diálogo sobre la página" },
  Popover: {
    en: "A floating panel next to its target",
    es: "Un panel flotante junto a su disparador",
  },
  Tooltip: { en: "A hint shown on hover", es: "Una ayuda que aparece al pasar el mouse" },

  // Data display
  Accordion: { en: "Sections you can expand", es: "Secciones que se pueden desplegar" },
  Avatar: { en: "A profile picture or initials", es: "Una foto de perfil o iniciales" },
  AvatarGroup: { en: "Several avatars stacked", es: "Varios avatares apilados" },
  Badge: { en: "A small status label", es: "Una etiqueta chica de estado" },
  Card: { en: "A surface for grouping content", es: "Una superficie para agrupar contenido" },
  ColorSwatch: { en: "A square of one color", es: "Un cuadrado de un color" },
  Image: { en: "A picture from a URL", es: "Una imagen desde una URL" },
  Indicator: {
    en: "A dot or badge on another element",
    es: "Un punto o badge sobre otro elemento",
  },
  Kbd: { en: "A keyboard shortcut key", es: "Una tecla de atajo" },
  Spoiler: { en: "Long text that can be expanded", es: "Texto largo que se puede expandir" },
  ThemeIcon: { en: "An icon in a colored tile", es: "Un ícono dentro de un cuadro de color" },
  Timeline: { en: "Events in order", es: "Eventos en orden" },

  // Typography
  Blockquote: { en: "A quote with a citation", es: "Una cita con su autor" },
  Code: { en: "Inline code", es: "Código en línea" },
  Highlight: { en: "Text with a highlighted part", es: "Texto con una parte resaltada" },
  List: { en: "A bulleted or numbered list", es: "Una lista con viñetas o numerada" },
  Mark: { en: "Text marked as important", es: "Texto marcado como importante" },
  Table: { en: "Rows and columns of data", es: "Filas y columnas de datos" },
  Text: { en: "A paragraph or a line of text", es: "Un párrafo o una línea de texto" },
  Title: { en: "A heading, from h1 to h6", es: "Un título, de h1 a h6" },

  // Miscellaneous
  Box: { en: "A plain container you can style", es: "Un contenedor simple para estilizar" },
  Collapse: { en: "Shows or hides its content", es: "Muestra u oculta su contenido" },
  Divider: { en: "A line between sections", es: "Una línea entre secciones" },
  Paper: {
    en: "A surface with optional border and shadow",
    es: "Una superficie con borde y sombra opcionales",
  },
  ScrollArea: {
    en: "Content with a styled scrollbar",
    es: "Contenido con barra de desplazamiento estilizada",
  },
  Transition: { en: "Animates an element in and out", es: "Anima un elemento al entrar y salir" },
};

/** Looks up the description for a component type in one language, if there is one. */
export function describeComponent(type: string, lang: "en" | "es"): string | undefined {
  return componentDescriptions[type]?.[lang];
}
