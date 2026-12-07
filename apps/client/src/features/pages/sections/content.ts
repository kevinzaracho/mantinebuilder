/** Content sections: article and blog cards. */

import { Icon, L, N, type SectionDraft } from "./build";
import type { SectionTemplate } from "./types";

function post(
  icon: string,
  tag: [string, string],
  title: [string, string],
  excerpt: [string, string],
  author: [string, string],
  meta: string,
): SectionDraft {
  return N("Card", { padding: "md", radius: "md", withBorder: true }, [
    N("Card", { padding: 0, radius: "md", withBorder: false, bg: "blue.0", h: 150 }, [
      N("Center", { h: 150 }, [
        Icon(icon, { size: "2.5rem", color: "var(--mantine-color-blue-6)" }),
      ]),
    ]),
    N("Stack", { gap: "xs", mt: "md" }, [
      N("Badge", { variant: "light", size: "sm", children: L(tag[0], tag[1]) }),
      N("Text", { fw: 600, lineClamp: 2, children: L(title[0], title[1]) }),
      N("Text", { size: "sm", c: "dimmed", lineClamp: 3, children: L(excerpt[0], excerpt[1]) }),
      N("Group", { gap: "xs", mt: "xs" }, [
        N("Avatar", { size: "sm", radius: "xl", color: "blue", children: initials(author[0]) }),
        N("Text", {
          size: "xs",
          c: "dimmed",
          children: L(`${author[0]} · ${meta}`, `${author[1]} · ${meta}`),
        }),
      ]),
    ]),
  ]);
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const blogCards: SectionTemplate = {
  id: "blog-cards",
  category: "content",
  name: L("Blog cards", "Tarjetas de notas"),
  description: L(
    "Three article cards with tag, excerpt and author",
    "Tres tarjetas de artículos con etiqueta, extracto y autor",
  ),
  icon: "IconNews",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: "xl" }, [
        N("Group", { justify: "space-between", align: "flex-end", wrap: "wrap", gap: "md" }, [
          N("Stack", { gap: 4 }, [
            N("Title", { order: 2, children: L("Latest from the blog", "Lo último del blog") }),
            N("Text", {
              c: "dimmed",
              children: L(
                "Notes on design systems and shipping.",
                "Notas sobre sistemas de diseño y cómo lanzar.",
              ),
            }),
          ]),
          N("Button", {
            variant: "subtle",
            rightSection: Icon("IconArrowRight", { size: "1rem" }),
            children: L("All posts", "Todas las notas"),
          }),
        ]),
        N("SimpleGrid", { cols: { base: 1, sm: 2, md: 3 }, spacing: "lg" }, [
          post(
            "IconBook",
            ["Guide", "Guía"],
            ["Designing with tokens", "Diseñar con tokens"],
            [
              "How a small set of theme values keeps every page consistent.",
              "Cómo un set chico de valores del tema mantiene todas las páginas consistentes.",
            ],
            ["Ana García", "Ana García"],
            "6 min",
          ),
          post(
            "IconRocket",
            ["Release", "Versión"],
            ["What changed in v5", "Qué cambió en la v5"],
            [
              "Real-time editing, a new inspector and code export for every page.",
              "Edición en tiempo real, un nuevo inspector y exportación de código para cada página.",
            ],
            ["Martín Pérez", "Martín Pérez"],
            "4 min",
          ),
          post(
            "IconUsers",
            ["Teams", "Equipos"],
            ["Roles that match how you work", "Roles que se ajustan a cómo trabajan"],
            [
              "Owners, editors and viewers, and what each one can change.",
              "Dueños, editores y lectores, y qué puede cambiar cada uno.",
            ],
            ["Lucía Gómez", "Lucía Gómez"],
            "5 min",
          ),
        ]),
      ]),
    ]),
  ]),
};

export const contentSections: SectionTemplate[] = [blogCards];
