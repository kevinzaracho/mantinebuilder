import { randomUuid } from "@mantinebuilder/shared/utils";
/**
 * Dashboard Template
 *
 * A stats dashboard with cards, progress indicators, and data tables.
 */

import type { PageTemplate } from "./index";
import type { PageNode } from "@shared/schemas";

function generateId(): string {
  return randomUuid();
}

function createDashboardNodes(): PageNode[] {
  return [
    {
      id: generateId(),
      type: "Container",
      props: { size: "lg", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Stack",
          props: { gap: "xl" },
          children: [
            // HEADER
            {
              id: generateId(),
              type: "Group",
              props: { justify: "space-between", align: "center" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { gap: "xs" },
                  children: [
                    { id: generateId(), type: "Title", props: { order: 2, children: "Dashboard" } },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "dimmed", children: "Welcome back! Here's what's happening." },
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Button",
                  props: {
                    leftSection: {
                      id: generateId(),
                      type: "TablerIcon",
                      props: { icon: "IconPlus", size: "1rem" },
                      children: [],
                    },
                    children: "New Project",
                  },
                },
              ],
            },

            // STATS CARDS
            {
              id: generateId(),
              type: "SimpleGrid",
              props: { cols: 4, spacing: "lg" },
              children: [
                {
                  id: generateId(),
                  type: "Card",
                  props: { padding: "lg", radius: "md", withBorder: true },
                  children: [
                    {
                      id: generateId(),
                      type: "Group",
                      props: { justify: "space-between", align: "flex-start" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                tt: "uppercase",
                                fw: "600",
                                children: "Revenue",
                              },
                            },
                            {
                              id: generateId(),
                              type: "Title",
                              props: { order: 3, children: "$13,456" },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "xs" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Badge",
                                  props: {
                                    color: "green",
                                    variant: "light",
                                    size: "sm",
                                    children: "+12%",
                                  },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "vs last month" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "ThemeIcon",
                          props: { size: 40, radius: "md", variant: "light", color: "blue" },
                          children: [
                            {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconCurrencyDollar", size: "1.25rem" },
                              children: [],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Card",
                  props: { padding: "lg", radius: "md", withBorder: true },
                  children: [
                    {
                      id: generateId(),
                      type: "Group",
                      props: { justify: "space-between", align: "flex-start" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                tt: "uppercase",
                                fw: "600",
                                children: "Users",
                              },
                            },
                            {
                              id: generateId(),
                              type: "Title",
                              props: { order: 3, children: "2,345" },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "xs" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Badge",
                                  props: {
                                    color: "green",
                                    variant: "light",
                                    size: "sm",
                                    children: "+8%",
                                  },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "vs last month" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "ThemeIcon",
                          props: { size: 40, radius: "md", variant: "light", color: "green" },
                          children: [
                            {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconUsers", size: "1.25rem" },
                              children: [],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Card",
                  props: { padding: "lg", radius: "md", withBorder: true },
                  children: [
                    {
                      id: generateId(),
                      type: "Group",
                      props: { justify: "space-between", align: "flex-start" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                tt: "uppercase",
                                fw: "600",
                                children: "Orders",
                              },
                            },
                            {
                              id: generateId(),
                              type: "Title",
                              props: { order: 3, children: "456" },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "xs" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Badge",
                                  props: {
                                    color: "red",
                                    variant: "light",
                                    size: "sm",
                                    children: "-3%",
                                  },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "vs last month" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "ThemeIcon",
                          props: { size: 40, radius: "md", variant: "light", color: "orange" },
                          children: [
                            {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconShoppingCart", size: "1.25rem" },
                              children: [],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Card",
                  props: { padding: "lg", radius: "md", withBorder: true },
                  children: [
                    {
                      id: generateId(),
                      type: "Group",
                      props: { justify: "space-between", align: "flex-start" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                tt: "uppercase",
                                fw: "600",
                                children: "Conversion",
                              },
                            },
                            {
                              id: generateId(),
                              type: "Title",
                              props: { order: 3, children: "3.2%" },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "xs" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Badge",
                                  props: {
                                    color: "green",
                                    variant: "light",
                                    size: "sm",
                                    children: "+0.5%",
                                  },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "vs last month" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "ThemeIcon",
                          props: { size: 40, radius: "md", variant: "light", color: "violet" },
                          children: [
                            {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconTrendingUp", size: "1.25rem" },
                              children: [],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },

            // PROGRESS SECTION
            {
              id: generateId(),
              type: "SimpleGrid",
              props: { cols: 2, spacing: "lg" },
              children: [
                {
                  id: generateId(),
                  type: "Card",
                  props: { padding: "lg", radius: "md", withBorder: true },
                  children: [
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { fw: "600", children: "Project Progress" },
                        },
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "sm" },
                          children: [
                            {
                              id: generateId(),
                              type: "Group",
                              props: { justify: "space-between" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Website Redesign" },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", c: "dimmed", children: "75%" },
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Progress",
                              props: { value: 75, color: "blue", size: "sm", radius: "xl" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "sm" },
                          children: [
                            {
                              id: generateId(),
                              type: "Group",
                              props: { justify: "space-between" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Mobile App" },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", c: "dimmed", children: "45%" },
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Progress",
                              props: { value: 45, color: "green", size: "sm", radius: "xl" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "sm" },
                          children: [
                            {
                              id: generateId(),
                              type: "Group",
                              props: { justify: "space-between" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "API Integration" },
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", c: "dimmed", children: "90%" },
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Progress",
                              props: { value: 90, color: "violet", size: "sm", radius: "xl" },
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Card",
                  props: { padding: "lg", radius: "md", withBorder: true },
                  children: [
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { fw: "600", children: "Recent Activity" },
                        },
                        {
                          id: generateId(),
                          type: "Timeline",
                          props: { active: 1, bulletSize: 20 },
                          children: [
                            {
                              id: generateId(),
                              type: "TimelineItem",
                              props: { title: "New user registered" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "2 minutes ago" },
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "TimelineItem",
                              props: { title: "Order #1234 placed" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "15 minutes ago" },
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "TimelineItem",
                              props: { title: "Server updated" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "xs", c: "dimmed", children: "1 hour ago" },
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

export const dashboardTemplate: PageTemplate = {
  id: "dashboard",
  name: "Dashboard",
  description: "Stats dashboard with cards, progress bars, and activity feed",
  category: "utility",
  icon: "IconLayoutDashboard",
  nodes: createDashboardNodes(),
};
