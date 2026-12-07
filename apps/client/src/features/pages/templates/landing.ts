import { randomUuid } from "@mantinebuilder/shared/utils";
/**
 * Landing Page Template
 *
 * A comprehensive SaaS landing page with hero, features, stats, testimonials,
 * pricing, FAQ, and CTA sections showcasing many Mantine components.
 */

import type { PageTemplate } from "./index";
import type { PageNode } from "@shared/schemas";

function generateId(): string {
  return randomUuid();
}

function createLandingNodes(): PageNode[] {
  return [
    // HERO SECTION
    {
      id: generateId(),
      type: "Container",
      props: { size: "lg", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Stack",
          props: { align: "center", gap: "xl", py: "xl" },
          children: [
            {
              id: generateId(),
              type: "Badge",
              props: {
                variant: "light",
                color: "blue",
                size: "lg",
                radius: "xl",
                children: "✨ Introducing v2.0",
              },
            },
            {
              id: generateId(),
              type: "Title",
              props: {
                order: 1,
                ta: "center",
                size: "3rem",
                children: "Build Amazing Products Faster",
              },
            },
            {
              id: generateId(),
              type: "Text",
              props: {
                size: "xl",
                c: "dimmed",
                ta: "center",
                maw: 600,
                children:
                  "The all-in-one platform that helps teams ship products 10x faster. Start building today.",
              },
            },
            {
              id: generateId(),
              type: "Group",
              props: { justify: "center", gap: "md" },
              children: [
                {
                  id: generateId(),
                  type: "Button",
                  props: {
                    size: "lg",
                    variant: "filled",
                    children: "Get Started Free",
                    leftSection: {
                      id: generateId(),
                      type: "TablerIcon",
                      props: { icon: "IconRocket", size: "1.25rem" },
                      children: [],
                    },
                  },
                },
                {
                  id: generateId(),
                  type: "Button",
                  props: {
                    size: "lg",
                    variant: "light",
                    children: "View Demo",
                    leftSection: {
                      id: generateId(),
                      type: "TablerIcon",
                      props: { icon: "IconPlayerPlay", size: "1.25rem" },
                      children: [],
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
    },

    // LOGO CLOUD / SOCIAL PROOF
    {
      id: generateId(),
      type: "Box",
      props: { py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "lg" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { gap: "lg", align: "center" },
              children: [
                {
                  id: generateId(),
                  type: "Text",
                  props: {
                    c: "dimmed",
                    size: "sm",
                    tt: "uppercase",
                    fw: 500,
                    children: "Trusted by leading companies worldwide",
                  },
                },
                {
                  id: generateId(),
                  type: "Group",
                  props: { justify: "center", gap: "xl" },
                  children: [
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "dimmed", size: "xl", fw: 700, children: "Acme Corp" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "dimmed", size: "xl", fw: 700, children: "Globex" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "dimmed", size: "xl", fw: 700, children: "Initech" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "dimmed", size: "xl", fw: 700, children: "Umbrella" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "dimmed", size: "xl", fw: 700, children: "Hooli" },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },

    // FEATURES SECTION
    {
      id: generateId(),
      type: "Box",
      props: { bg: "var(--mantine-color-gray-light)", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "lg" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { gap: "xl" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { align: "center", gap: "xs" },
                  children: [
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "blue",
                        fw: "600",
                        tt: "uppercase",
                        size: "sm",
                        children: "Features",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Title",
                      props: { order: 2, ta: "center", children: "Everything you need to succeed" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "dimmed",
                        ta: "center",
                        maw: 500,
                        children: "Powerful features designed to help you build, launch, and grow.",
                      },
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "SimpleGrid",
                  props: { cols: 3, spacing: "xl" },
                  children: [
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 50, radius: "md", variant: "light", color: "blue" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconBolt", size: "1.5rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Lightning Fast" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children:
                                  "Built for performance. Optimized to deliver the fastest experience.",
                              },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 50, radius: "md", variant: "light", color: "green" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconShield", size: "1.5rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Secure by Default" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children: "Enterprise-grade security with end-to-end encryption.",
                              },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 50, radius: "md", variant: "light", color: "violet" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconPuzzle", size: "1.5rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Fully Extensible" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children:
                                  "Connect with hundreds of integrations or build your own.",
                              },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 50, radius: "md", variant: "light", color: "orange" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconDeviceAnalytics", size: "1.5rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Real-time Analytics" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children:
                                  "Track every metric that matters with beautiful dashboards.",
                              },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 50, radius: "md", variant: "light", color: "cyan" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconCloud", size: "1.5rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Cloud Native" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children: "Deploy anywhere with our containerized architecture.",
                              },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "ThemeIcon",
                              props: { size: 50, radius: "md", variant: "light", color: "pink" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconUsers", size: "1.5rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { fw: "600", size: "lg", children: "Team Collaboration" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children: "Work together seamlessly with real-time collaboration.",
                              },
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

    // STATS SECTION
    {
      id: generateId(),
      type: "Container",
      props: { size: "lg", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "SimpleGrid",
          props: { cols: 4, spacing: "xl" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "xs" },
              children: [
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 2, c: "blue", children: "10K+" },
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: { c: "dimmed", children: "Happy Customers" },
                },
              ],
            },
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "xs" },
              children: [
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 2, c: "blue", children: "99.9%" },
                },
                { id: generateId(), type: "Text", props: { c: "dimmed", children: "Uptime SLA" } },
              ],
            },
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "xs" },
              children: [
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 2, c: "blue", children: "50M+" },
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: { c: "dimmed", children: "API Requests/Day" },
                },
              ],
            },
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "xs" },
              children: [
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 2, c: "blue", children: "24/7" },
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: { c: "dimmed", children: "Support Available" },
                },
              ],
            },
          ],
        },
      ],
    },

    // HOW IT WORKS SECTION
    {
      id: generateId(),
      type: "Box",
      props: { py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "lg" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { gap: "xl" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { align: "center", gap: "xs" },
                  children: [
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "green",
                        fw: "600",
                        tt: "uppercase",
                        size: "sm",
                        children: "How it works",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Title",
                      props: { order: 2, ta: "center", children: "Get started in 3 simple steps" },
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "SimpleGrid",
                  props: { cols: 3, spacing: "xl" },
                  children: [
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { align: "center", gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Avatar",
                          props: { size: "xl", radius: "xl", color: "blue", children: "1" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: { fw: 600, size: "lg", ta: "center", children: "Create Account" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            c: "dimmed",
                            ta: "center",
                            size: "sm",
                            children:
                              "Sign up for free in under 30 seconds. No credit card required.",
                          },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { align: "center", gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Avatar",
                          props: { size: "xl", radius: "xl", color: "green", children: "2" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            fw: 600,
                            size: "lg",
                            ta: "center",
                            children: "Configure Your Workspace",
                          },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            c: "dimmed",
                            ta: "center",
                            size: "sm",
                            children: "Set up your team, invite members, and customize settings.",
                          },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { align: "center", gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Avatar",
                          props: { size: "xl", radius: "xl", color: "violet", children: "3" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: { fw: 600, size: "lg", ta: "center", children: "Start Building" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            c: "dimmed",
                            ta: "center",
                            size: "sm",
                            children: "Launch your first project and see results immediately.",
                          },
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

    // TESTIMONIALS SECTION
    {
      id: generateId(),
      type: "Box",
      props: { bg: "var(--mantine-color-gray-light)", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "lg" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { gap: "xl" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { align: "center", gap: "xs" },
                  children: [
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "violet",
                        fw: "600",
                        tt: "uppercase",
                        size: "sm",
                        children: "Testimonials",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Title",
                      props: { order: 2, ta: "center", children: "Loved by developers worldwide" },
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "SimpleGrid",
                  props: { cols: 3, spacing: "xl" },
                  children: [
                    {
                      id: generateId(),
                      type: "Card",
                      props: { padding: "xl", radius: "md", withBorder: true },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "Rating",
                              props: { value: 5, readOnly: true },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                size: "sm",
                                fs: "italic",
                                children:
                                  '"This platform has completely transformed how our team works. We shipped our MVP in half the time."',
                              },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "sm" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Avatar",
                                  props: { radius: "xl", color: "blue", children: "SJ" },
                                },
                                {
                                  id: generateId(),
                                  type: "Stack",
                                  props: { gap: 0 },
                                  children: [
                                    {
                                      id: generateId(),
                                      type: "Text",
                                      props: { fw: 600, size: "sm", children: "Sarah Johnson" },
                                    },
                                    {
                                      id: generateId(),
                                      type: "Text",
                                      props: {
                                        c: "dimmed",
                                        size: "xs",
                                        children: "CTO at TechStart",
                                      },
                                    },
                                  ],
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
                      props: { padding: "xl", radius: "md", withBorder: true },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "Rating",
                              props: { value: 5, readOnly: true },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                size: "sm",
                                fs: "italic",
                                children:
                                  '"The best developer experience I\'ve had in years. The documentation is excellent and support is top-notch."',
                              },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "sm" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Avatar",
                                  props: { radius: "xl", color: "green", children: "MC" },
                                },
                                {
                                  id: generateId(),
                                  type: "Stack",
                                  props: { gap: 0 },
                                  children: [
                                    {
                                      id: generateId(),
                                      type: "Text",
                                      props: { fw: 600, size: "sm", children: "Michael Chen" },
                                    },
                                    {
                                      id: generateId(),
                                      type: "Text",
                                      props: {
                                        c: "dimmed",
                                        size: "xs",
                                        children: "Lead Developer at ScaleUp",
                                      },
                                    },
                                  ],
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
                      props: { padding: "xl", radius: "md", withBorder: true },
                      children: [
                        {
                          id: generateId(),
                          type: "Stack",
                          props: { gap: "md" },
                          children: [
                            {
                              id: generateId(),
                              type: "Rating",
                              props: { value: 5, readOnly: true },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                size: "sm",
                                fs: "italic",
                                children:
                                  '"We migrated from three different tools to this single platform. Saved us $50K/year in tooling costs."',
                              },
                            },
                            {
                              id: generateId(),
                              type: "Group",
                              props: { gap: "sm" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "Avatar",
                                  props: { radius: "xl", color: "orange", children: "EP" },
                                },
                                {
                                  id: generateId(),
                                  type: "Stack",
                                  props: { gap: 0 },
                                  children: [
                                    {
                                      id: generateId(),
                                      type: "Text",
                                      props: { fw: 600, size: "sm", children: "Emily Parker" },
                                    },
                                    {
                                      id: generateId(),
                                      type: "Text",
                                      props: {
                                        c: "dimmed",
                                        size: "xs",
                                        children: "VP Engineering at GrowthCo",
                                      },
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
      ],
    },

    // PRICING SECTION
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
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "xs" },
              children: [
                {
                  id: generateId(),
                  type: "Text",
                  props: {
                    c: "orange",
                    fw: "600",
                    tt: "uppercase",
                    size: "sm",
                    children: "Pricing",
                  },
                },
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 2, ta: "center", children: "Simple, transparent pricing" },
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: {
                    c: "dimmed",
                    ta: "center",
                    maw: 500,
                    children:
                      "Choose the plan that's right for your team. All plans include a 14-day free trial.",
                  },
                },
              ],
            },
            {
              id: generateId(),
              type: "SimpleGrid",
              props: { cols: 3, spacing: "xl" },
              children: [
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
                              props: { fw: 600, size: "lg", children: "Starter" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children: "For individuals and small teams",
                              },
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
                              props: { order: 2, children: "$19" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { c: "dimmed", children: "/month" },
                            },
                          ],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Up to 5 team members" },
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "10 projects" },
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Email support" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Button",
                          props: { variant: "light", fullWidth: true, children: "Get Started" },
                        },
                      ],
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Card",
                  props: {
                    padding: "xl",
                    radius: "md",
                    withBorder: true,
                    style: { borderColor: "var(--mantine-color-blue-6)", borderWidth: 2 },
                  },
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
                                  props: { fw: 600, size: "lg", children: "Pro" },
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
                              props: { variant: "filled", color: "blue", children: "Popular" },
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
                              props: { order: 2, children: "$49" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: { c: "dimmed", children: "/month" },
                            },
                          ],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Up to 20 team members" },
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "API access" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Button",
                          props: { variant: "filled", fullWidth: true, children: "Get Started" },
                        },
                      ],
                    },
                  ],
                },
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
                              props: { fw: 600, size: "lg", children: "Enterprise" },
                            },
                            {
                              id: generateId(),
                              type: "Text",
                              props: {
                                c: "dimmed",
                                size: "sm",
                                children: "For large organizations",
                              },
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
                              props: { order: 2, children: "Custom" },
                            },
                          ],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Unlimited team members" },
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "Custom integrations" },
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "SLA guarantee" },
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
                                  type: "TablerIcon",
                                  props: { icon: "IconCheck", size: "1rem", color: "green" },
                                  children: [],
                                },
                                {
                                  id: generateId(),
                                  type: "Text",
                                  props: { size: "sm", children: "On-premise option" },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Button",
                          props: { variant: "outline", fullWidth: true, children: "Contact Sales" },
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

    // FAQ SECTION
    {
      id: generateId(),
      type: "Box",
      props: { bg: "var(--mantine-color-gray-light)", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "md" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { gap: "xl" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { align: "center", gap: "xs" },
                  children: [
                    {
                      id: generateId(),
                      type: "Text",
                      props: { c: "cyan", fw: "600", tt: "uppercase", size: "sm", children: "FAQ" },
                    },
                    {
                      id: generateId(),
                      type: "Title",
                      props: { order: 2, ta: "center", children: "Frequently asked questions" },
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Accordion",
                  props: { variant: "separated", radius: "md" },
                  children: [
                    {
                      id: generateId(),
                      type: "AccordionItem",
                      props: { value: "faq-1" },
                      children: [
                        {
                          id: generateId(),
                          type: "AccordionControl",
                          props: { children: "How does the free trial work?" },
                          children: [],
                        },
                        {
                          id: generateId(),
                          type: "AccordionPanel",
                          props: {
                            children:
                              "You get full access to all features for 14 days. No credit card required. Cancel anytime.",
                          },
                          children: [],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "AccordionItem",
                      props: { value: "faq-2" },
                      children: [
                        {
                          id: generateId(),
                          type: "AccordionControl",
                          props: { children: "Can I change plans later?" },
                          children: [],
                        },
                        {
                          id: generateId(),
                          type: "AccordionPanel",
                          props: {
                            children:
                              "Yes! You can upgrade or downgrade your plan at any time. Changes take effect immediately.",
                          },
                          children: [],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "AccordionItem",
                      props: { value: "faq-3" },
                      children: [
                        {
                          id: generateId(),
                          type: "AccordionControl",
                          props: { children: "What payment methods do you accept?" },
                          children: [],
                        },
                        {
                          id: generateId(),
                          type: "AccordionPanel",
                          props: {
                            children:
                              "We accept all major credit cards, PayPal, and wire transfers for enterprise customers.",
                          },
                          children: [],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "AccordionItem",
                      props: { value: "faq-4" },
                      children: [
                        {
                          id: generateId(),
                          type: "AccordionControl",
                          props: { children: "Is there a refund policy?" },
                          children: [],
                        },
                        {
                          id: generateId(),
                          type: "AccordionPanel",
                          props: {
                            children:
                              "Yes, we offer a 30-day money-back guarantee. If you're not satisfied, contact us for a full refund.",
                          },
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
      ],
    },

    // NEWSLETTER SECTION
    {
      id: generateId(),
      type: "Container",
      props: { size: "md", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Paper",
          props: { p: "xl", radius: "lg", withBorder: true },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "lg" },
              children: [
                {
                  id: generateId(),
                  type: "ThemeIcon",
                  props: { size: 60, radius: "xl", variant: "light", color: "blue" },
                  children: [
                    {
                      id: generateId(),
                      type: "TablerIcon",
                      props: { icon: "IconMail", size: "2rem" },
                      children: [],
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 3, ta: "center", children: "Stay up to date" },
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: {
                    c: "dimmed",
                    ta: "center",
                    maw: 400,
                    children:
                      "Subscribe to our newsletter for product updates, tips, and exclusive offers.",
                  },
                },
                {
                  id: generateId(),
                  type: "Group",
                  props: { justify: "center", gap: "sm" },
                  children: [
                    {
                      id: generateId(),
                      type: "TextInput",
                      props: { placeholder: "Enter your email", size: "md", w: 300 },
                    },
                    {
                      id: generateId(),
                      type: "Button",
                      props: { size: "md", children: "Subscribe" },
                    },
                  ],
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: {
                    c: "dimmed",
                    size: "xs",
                    children: "We respect your privacy. Unsubscribe at any time.",
                  },
                },
              ],
            },
          ],
        },
      ],
    },

    // CTA SECTION
    {
      id: generateId(),
      type: "Box",
      props: { bg: "blue", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "md" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { align: "center", gap: "lg", py: "xl" },
              children: [
                {
                  id: generateId(),
                  type: "Title",
                  props: { order: 2, c: "white", ta: "center", children: "Ready to get started?" },
                },
                {
                  id: generateId(),
                  type: "Text",
                  props: {
                    c: "white",
                    ta: "center",
                    opacity: 0.9,
                    maw: 400,
                    children:
                      "Join thousands of teams already using our platform to build amazing products.",
                  },
                },
                {
                  id: generateId(),
                  type: "Group",
                  props: { gap: "md" },
                  children: [
                    {
                      id: generateId(),
                      type: "Button",
                      props: {
                        size: "lg",
                        variant: "white",
                        color: "blue",
                        children: "Start Free Trial",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Button",
                      props: {
                        size: "lg",
                        variant: "outline",
                        color: "white",
                        children: "Contact Sales",
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },

    // FOOTER
    {
      id: generateId(),
      type: "Box",
      props: { bg: "var(--mantine-color-dark-7)", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "lg" },
          children: [
            {
              id: generateId(),
              type: "Stack",
              props: { gap: "xl" },
              children: [
                {
                  id: generateId(),
                  type: "SimpleGrid",
                  props: { cols: 4, spacing: "xl" },
                  children: [
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { c: "white", fw: 700, size: "lg", children: "Acme Inc" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            c: "dimmed",
                            size: "sm",
                            children:
                              "Building the future of software development, one feature at a time.",
                          },
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { gap: "xs" },
                          children: [
                            {
                              id: generateId(),
                              type: "ActionIcon",
                              props: { variant: "subtle", color: "gray", size: "lg" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconBrandTwitter", size: "1.2rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "ActionIcon",
                              props: { variant: "subtle", color: "gray", size: "lg" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconBrandGithub", size: "1.2rem" },
                                  children: [],
                                },
                              ],
                            },
                            {
                              id: generateId(),
                              type: "ActionIcon",
                              props: { variant: "subtle", color: "gray", size: "lg" },
                              children: [
                                {
                                  id: generateId(),
                                  type: "TablerIcon",
                                  props: { icon: "IconBrandLinkedin", size: "1.2rem" },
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
                      type: "Stack",
                      props: { gap: "sm" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { c: "white", fw: 600, children: "Product" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Features" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Pricing" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Documentation" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Changelog" },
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
                          type: "Text",
                          props: { c: "white", fw: 600, children: "Company" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "About" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Blog" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Careers" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Contact" },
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
                          type: "Text",
                          props: { c: "white", fw: 600, children: "Legal" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Privacy Policy" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Terms of Service" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Cookie Policy" },
                        },
                      ],
                    },
                  ],
                },
                { id: generateId(), type: "Divider", props: { color: "dark.5" } },
                {
                  id: generateId(),
                  type: "Group",
                  props: { justify: "space-between" },
                  children: [
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "dimmed",
                        size: "sm",
                        children: "© 2024 Acme Inc. All rights reserved.",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Group",
                      props: { gap: "lg" },
                      children: [
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Privacy" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Terms" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { c: "dimmed", size: "sm", children: "Cookies" },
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

export const landingTemplate: PageTemplate = {
  id: "landing",
  name: "Landing Page",
  description:
    "Comprehensive SaaS landing page with hero, features, testimonials, pricing, FAQ, and footer",
  category: "marketing",
  icon: "IconRocket",
  nodes: createLandingNodes(),
};
