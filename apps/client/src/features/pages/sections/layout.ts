/** Layout sections: site footers. */

import { Icon, L, N, type SectionDraft } from "./build";
import type { SectionTemplate } from "./types";

function linkColumn(title: [string, string], links: [string, string][]): SectionDraft {
  return N("GridCol", { span: { base: 6, md: 2 } }, [
    N("Stack", { gap: "xs" }, [
      N("Text", { fw: 600, size: "sm", children: L(title[0], title[1]) }),
      ...links.map(([en, es]) =>
        N("Anchor", { href: "#", size: "sm", c: "dimmed", children: L(en, es) }),
      ),
    ]),
  ]);
}

const footerLinks: SectionTemplate = {
  id: "footer-links",
  category: "layout",
  name: L("Footer, columns", "Footer con columnas"),
  description: L(
    "Brand blurb, three link columns and legal links",
    "Descripción de la marca, tres columnas de enlaces y legales",
  ),
  icon: "IconLayoutBottombar",
  draft: N("Box", { py: 48, px: "md", bg: "gray.0" }, [
    N("Container", { size: "lg" }, [
      N("Stack", { gap: "xl" }, [
        N("Grid", { gap: "xl" }, [
          N("GridCol", { span: { base: 12, md: 4 } }, [
            N("Stack", { gap: "xs" }, [
              N("Group", { gap: "xs" }, [
                N("ThemeIcon", { size: "md", radius: "md", variant: "filled", color: "blue" }, [
                  Icon("IconBolt", { size: "1rem" }),
                ]),
                N("Text", { fw: 700, children: "Brand" }),
              ]),
              N("Text", {
                size: "sm",
                c: "dimmed",
                maw: 280,
                children: L(
                  "Build pages that feel like yours, then ship the code.",
                  "Armá páginas que se sientan tuyas y después lanzá el código.",
                ),
              }),
            ]),
          ]),
          linkColumn(
            ["Product", "Producto"],
            [
              ["Features", "Funcionalidades"],
              ["Pricing", "Precios"],
              ["Changelog", "Novedades"],
            ],
          ),
          linkColumn(
            ["Company", "Empresa"],
            [
              ["About", "Nosotros"],
              ["Careers", "Trabajá con nosotros"],
              ["Contact", "Contacto"],
            ],
          ),
          linkColumn(
            ["Resources", "Recursos"],
            [
              ["Docs", "Documentación"],
              ["Help center", "Centro de ayuda"],
              ["Status", "Estado del servicio"],
            ],
          ),
        ]),
        N("Divider"),
        N("Group", { justify: "space-between", wrap: "wrap", gap: "md" }, [
          N("Text", {
            size: "sm",
            c: "dimmed",
            children: L("© Brand. All rights reserved.", "© Brand. Todos los derechos reservados."),
          }),
          N("Group", { gap: "lg" }, [
            N("Anchor", {
              href: "#",
              size: "sm",
              c: "dimmed",
              children: L("Privacy", "Privacidad"),
            }),
            N("Anchor", { href: "#", size: "sm", c: "dimmed", children: L("Terms", "Términos") }),
          ]),
        ]),
      ]),
    ]),
  ]),
};

const footerSimple: SectionTemplate = {
  id: "footer-simple",
  category: "layout",
  name: L("Footer, simple", "Footer simple"),
  description: L(
    "One row with the brand, links and copyright",
    "Una fila con la marca, enlaces y copyright",
  ),
  icon: "IconLayoutNavbar",
  draft: N("Box", { py: "md", px: "md", bg: "gray.0" }, [
    N("Container", { size: "lg" }, [
      N("Group", { justify: "space-between", wrap: "wrap", gap: "md" }, [
        N("Group", { gap: "xs" }, [
          N("ThemeIcon", { size: "md", radius: "md", variant: "filled", color: "blue" }, [
            Icon("IconBolt", { size: "1rem" }),
          ]),
          N("Text", { fw: 700, children: "Brand" }),
        ]),
        N("Group", { gap: "lg" }, [
          N("Anchor", {
            href: "#",
            size: "sm",
            c: "dimmed",
            children: L("Features", "Funcionalidades"),
          }),
          N("Anchor", { href: "#", size: "sm", c: "dimmed", children: L("Pricing", "Precios") }),
          N("Anchor", { href: "#", size: "sm", c: "dimmed", children: L("Contact", "Contacto") }),
        ]),
        N("Text", { size: "sm", c: "dimmed", children: L("© Brand", "© Brand") }),
      ]),
    ]),
  ]),
};

export const layoutSections: SectionTemplate[] = [footerLinks, footerSimple];
