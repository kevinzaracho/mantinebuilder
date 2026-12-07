/** App sections: dashboard stat cards and an empty state. */

import { Icon, L, N, type SectionDraft } from "./build";
import type { SectionTemplate } from "./types";

function statCard(
  label: [string, string],
  value: string,
  delta: string,
  icon: string,
): SectionDraft {
  return N("Paper", { withBorder: true, radius: "md", p: "md" }, [
    N("Group", { justify: "space-between", align: "flex-start", wrap: "nowrap" }, [
      N("Stack", { gap: 4 }, [
        N("Text", { size: "xs", c: "dimmed", fw: 500, children: L(label[0], label[1]) }),
        N("Title", { order: 3, children: value }),
        N("Badge", {
          variant: "light",
          color: delta.startsWith("-") ? "red" : "teal",
          size: "sm",
          leftSection: Icon(delta.startsWith("-") ? "IconTrendingDown" : "IconTrendingUp", {
            size: "0.75rem",
          }),
          children: delta,
        }),
      ]),
      N("ThemeIcon", { size: "lg", radius: "md", variant: "light", color: "blue" }, [
        Icon(icon, { size: "1.125rem" }),
      ]),
    ]),
  ]);
}

const dashboardStats: SectionTemplate = {
  id: "dashboard-stats",
  category: "app",
  name: L("Dashboard stats", "Estadísticas del panel"),
  description: L(
    "Four KPI cards with trend badges and a range picker",
    "Cuatro tarjetas de KPI con tendencias y un selector de período",
  ),
  icon: "IconLayoutDashboard",
  draft: N("Stack", { gap: "md", p: "md" }, [
    N("Group", { justify: "space-between", wrap: "wrap", gap: "sm" }, [
      N("Title", { order: 3, children: L("Overview", "Resumen") }),
      N("Button", {
        size: "xs",
        variant: "default",
        leftSection: Icon("IconCalendar", { size: "0.875rem" }),
        children: L("Last 30 days", "Últimos 30 días"),
      }),
    ]),
    N("SimpleGrid", { cols: { base: 1, sm: 2, lg: 4 }, spacing: "md" }, [
      statCard(["Revenue", "Ingresos"], "$12,480", "+12.4%", "IconChartBar"),
      statCard(["Active users", "Usuarios activos"], "3,216", "+4.1%", "IconUsers"),
      statCard(["Orders", "Pedidos"], "482", "-2.3%", "IconShoppingCart"),
      statCard(["Conversion", "Conversión"], "3.8%", "+0.6 pts", "IconTarget"),
    ]),
  ]),
};

const emptyState: SectionTemplate = {
  id: "empty-state",
  category: "app",
  name: L("Empty state", "Estado vacío"),
  description: L(
    "Icon, explanation and the next actions",
    "Ícono, explicación y las próximas acciones",
  ),
  icon: "IconMoodEmpty",
  draft: N("Center", { py: "xl", px: "md" }, [
    N("Stack", { align: "center", gap: "md", maw: 420 }, [
      N("ThemeIcon", { size: 72, radius: "xl", variant: "light", color: "gray" }, [
        Icon("IconFolderOpen", { size: "2rem" }),
      ]),
      N("Title", {
        order: 3,
        ta: "center",
        children: L("No projects yet", "Todavía no hay proyectos"),
      }),
      N("Text", {
        size: "sm",
        c: "dimmed",
        ta: "center",
        children: L(
          "Create your first project, or describe what you want and let AI draft the first page.",
          "Creá tu primer proyecto o contá qué querés y dejá que la IA arme la primera página.",
        ),
      }),
      N("Group", { justify: "center", gap: "sm" }, [
        N("Button", {
          leftSection: Icon("IconPlus", { size: "1rem" }),
          children: L("Create project", "Crear proyecto"),
        }),
        N("Button", {
          variant: "default",
          leftSection: Icon("IconSparkles", { size: "1rem" }),
          children: L("Describe it with AI", "Describirlo con IA"),
        }),
      ]),
    ]),
  ]),
};

export const appSections: SectionTemplate[] = [dashboardStats, emptyState];
