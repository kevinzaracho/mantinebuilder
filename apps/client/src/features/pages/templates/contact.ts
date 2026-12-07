import { randomUuid } from "@mantinebuilder/shared/utils";
/**
 * Contact Page Template
 *
 * A professional contact page with form and info cards.
 */

import type { PageTemplate } from "./index";
import type { PageNode } from "@shared/schemas";

function generateId(): string {
  return randomUuid();
}

function createContactNodes(): PageNode[] {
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
              props: { variant: "light", color: "blue", size: "lg", children: "Contact Us" },
            },
            {
              id: generateId(),
              type: "Title",
              props: { order: 1, ta: "center", children: "Get in Touch" },
            },
            {
              id: generateId(),
              type: "Text",
              props: {
                size: "lg",
                c: "dimmed",
                ta: "center",
                maw: 500,
                children:
                  "Have questions? We'd love to hear from you. Send us a message and we'll respond as soon as possible.",
              },
            },
          ],
        },
      ],
    },

    // CONTACT INFO CARDS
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
            {
              id: generateId(),
              type: "Card",
              props: { padding: "xl", radius: "md", withBorder: true },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { align: "center", gap: "md" },
                  children: [
                    {
                      id: generateId(),
                      type: "ThemeIcon",
                      props: { size: 50, radius: "xl", variant: "light", color: "blue" },
                      children: [
                        {
                          id: generateId(),
                          type: "TablerIcon",
                          props: { icon: "IconMail", size: "1.5rem" },
                          children: [],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { fw: "600", size: "lg", ta: "center", children: "Email Us" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "dimmed",
                        ta: "center",
                        size: "sm",
                        children: "We'll respond within 24 hours",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Anchor",
                      props: {
                        href: "mailto:hello@example.com",
                        fw: "500",
                        children: "hello@example.com",
                      },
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
                  props: { align: "center", gap: "md" },
                  children: [
                    {
                      id: generateId(),
                      type: "ThemeIcon",
                      props: { size: 50, radius: "xl", variant: "light", color: "green" },
                      children: [
                        {
                          id: generateId(),
                          type: "TablerIcon",
                          props: { icon: "IconPhone", size: "1.5rem" },
                          children: [],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { fw: "600", size: "lg", ta: "center", children: "Call Us" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "dimmed",
                        ta: "center",
                        size: "sm",
                        children: "Mon-Fri from 9am to 6pm",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Anchor",
                      props: { href: "tel:+1234567890", fw: "500", children: "+1 (234) 567-890" },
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
                  props: { align: "center", gap: "md" },
                  children: [
                    {
                      id: generateId(),
                      type: "ThemeIcon",
                      props: { size: 50, radius: "xl", variant: "light", color: "violet" },
                      children: [
                        {
                          id: generateId(),
                          type: "TablerIcon",
                          props: { icon: "IconMapPin", size: "1.5rem" },
                          children: [],
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { fw: "600", size: "lg", ta: "center", children: "Visit Us" },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: {
                        c: "dimmed",
                        ta: "center",
                        size: "sm",
                        children: "Come say hello at our office",
                      },
                    },
                    {
                      id: generateId(),
                      type: "Text",
                      props: { fw: "500", ta: "center", children: "123 Main St, Tech City" },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },

    // CONTACT FORM
    {
      id: generateId(),
      type: "Box",
      props: { bg: "var(--mantine-color-gray-light)", py: "xl" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "sm" },
          children: [
            {
              id: generateId(),
              type: "Paper",
              props: { p: "xl", radius: "md", shadow: "sm" },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { gap: "md" },
                  children: [
                    {
                      id: generateId(),
                      type: "Title",
                      props: { order: 3, children: "Send us a message" },
                    },
                    {
                      id: generateId(),
                      type: "SimpleGrid",
                      props: { cols: 2, spacing: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "TextInput",
                          props: { label: "First Name", placeholder: "John" },
                        },
                        {
                          id: generateId(),
                          type: "TextInput",
                          props: { label: "Last Name", placeholder: "Doe" },
                        },
                      ],
                    },
                    {
                      id: generateId(),
                      type: "TextInput",
                      props: {
                        label: "Email",
                        placeholder: "john@example.com",
                        leftSection: {
                          id: generateId(),
                          type: "TablerIcon",
                          props: { icon: "IconMail", size: "1rem" },
                          children: [],
                        },
                      },
                    },
                    {
                      id: generateId(),
                      type: "TextInput",
                      props: { label: "Subject", placeholder: "How can we help?" },
                    },
                    {
                      id: generateId(),
                      type: "Textarea",
                      props: { label: "Message", placeholder: "Your message...", minRows: 4 },
                    },
                    {
                      id: generateId(),
                      type: "Button",
                      props: {
                        size: "md",
                        children: "Send Message",
                        leftSection: {
                          id: generateId(),
                          type: "TablerIcon",
                          props: { icon: "IconSend", size: "1rem" },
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
      ],
    },
  ];
}

export const contactTemplate: PageTemplate = {
  id: "contact",
  name: "Contact Page",
  description: "Contact page with info cards and message form",
  category: "forms",
  icon: "IconMail",
  nodes: createContactNodes(),
};
