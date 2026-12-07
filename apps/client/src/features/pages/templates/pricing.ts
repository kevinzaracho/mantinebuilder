import { randomUuid } from "@mantinebuilder/shared/utils";
/**
 * Pricing Page Template
 *
 * A pricing table with multiple tiers and feature comparison.
 */

import type { PageTemplate } from "./index";
import type { PageNode } from "@shared/schemas";

function generateId(): string {
  return randomUuid();
}

function createPricingNodes(): PageNode[] {
  return [
    // HEADER
    {
      id: generateId(),
      type: "Container",
      props: { size: "lg", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Stack",
          props: { align: "center", gap: "md" },
          children: [
            {
              id: generateId(),
              type: "Badge",
              props: { variant: "light", color: "blue", size: "lg", children: "Pricing" },
            },
            {
              id: generateId(),
              type: "Title",
              props: { order: 1, ta: "center", children: "Simple, transparent pricing" },
            },
            {
              id: generateId(),
              type: "Text",
              props: {
                size: "lg",
                c: "dimmed",
                ta: "center",
                maw: 500,
                children: "Choose the plan that fits your needs. Upgrade or downgrade at any time.",
              },
            },
          ],
        },
      ],
    },

    // PRICING CARDS
    {
      id: generateId(),
      type: "Container",
      props: { size: "lg", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "SimpleGrid",
          props: { cols: 3, spacing: "xl" },
          children: [
            // FREE TIER
            {
              id: generateId(),
              type: "Card",
              props: { padding: "xl", radius: "md", withBorder: true },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { gap: "lg" },
                  children: [
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "xs" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { fw: "600", size: "lg", children: "Free" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            c: "dimmed",
                            size: "sm",
                            children: "Perfect for getting started",
                          },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Group",
                      props: { align: "baseline", gap: "xs" },
                      children: [
                        { id: generateId(), type: "Title", props: { order: 1, children: "$0" } },
                        {
                          id: generateId(),
                          type: "Text",
                          props: { c: "dimmed", children: "/month" },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Button",
                      props: { variant: "default", fullWidth: true, children: "Get Started" },
                    },
                    { id: generateId(), type: "Divider", props: {} },
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "sm" },
                      children: [
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Up to 3 projects" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Basic analytics" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Community support" },
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            // PRO TIER
            {
              id: generateId(),
              type: "Card",
              props: { padding: "xl", radius: "md", withBorder: true, bg: "blue.0" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { gap: "lg" },
                  children: [
                    {
                      id: generateId(),
                      type: "Group",
                      props: { justify: "space-between" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Pro" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { c: "dimmed", size: "sm", children: "For growing teams" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Badge",
                          props: { color: "blue", children: "Popular" },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Group",
                      props: { align: "baseline", gap: "xs" },
                      children: [
                        { id: generateId(), type: "Title", props: { order: 1, children: "$29" } },
                        {
                          id: generateId(),
                          type: "Text",
                          props: { c: "dimmed", children: "/month" },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Button",
                      props: { fullWidth: true, children: "Start Free Trial" },
                    },
                    { id: generateId(), type: "Divider", props: {} },
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "sm" },
                      children: [
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Unlimited projects" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Advanced analytics" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Priority support" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Custom integrations" },
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            // ENTERPRISE TIER
            {
              id: generateId(),
              type: "Card",
              props: { padding: "xl", radius: "md", withBorder: true },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { gap: "lg" },
                  children: [
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "xs" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { fw: "600", size: "lg", children: "Enterprise" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: { c: "dimmed", size: "sm", children: "For large organizations" },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Group",
                      props: { align: "baseline", gap: "xs" },
                      children: [
                        {
                          id: generateId(),
                          type: "Title",
                          props: { order: 1, children: "Custom" },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Button",
                      props: { variant: "default", fullWidth: true, children: "Contact Sales" },
                    },
                    { id: generateId(), type: "Divider", props: {} },
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "sm" },
                      children: [
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Everything in Pro" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Dedicated support" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "Custom contracts" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 20, radius: "xl", color: "green", variant: "light" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "0.75rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { size: "sm", children: "SLA guarantees" },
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

export const pricingTemplate: PageTemplate = {
  id: "pricing",
  name: "Pricing Page",
  description: "Pricing table with multiple tiers and feature lists",
  category: "marketing",
  icon: "IconCurrencyDollar",
  nodes: createPricingNodes(),
};
