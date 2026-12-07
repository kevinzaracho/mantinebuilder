import { randomUuid } from "@mantinebuilder/shared/utils";
/**
 * Authentication Page Template
 *
 * A modern login/signup form with social login options.
 */

import type { PageTemplate } from "./index";
import type { PageNode } from "@shared/schemas";

function generateId(): string {
  return randomUuid();
}

function createAuthLoginNodes(): PageNode[] {
  return [
    {
      id: generateId(),
      type: "Center",
      props: { mih: "100vh", bg: "var(--mantine-color-gray-light)" },
      children: [
        {
          id: generateId(),
          type: "Container",
          props: { size: "xs", w: "100%" },
          children: [
            {
              id: generateId(),
              type: "Paper",
              props: { radius: "md", p: "xl", shadow: "md", withBorder: true },
              children: [
                {
                  id: generateId(),
                  type: "Stack",
                  props: { gap: "lg" },
                  children: [
                    // Header
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { align: "center", gap: "xs" },
                      children: [
                        {
                          id: generateId(),
                          type: "ThemeIcon",
                          props: { size: 56, radius: "xl", variant: "light", color: "blue" },
                          children: [
                            {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconUser", size: "1.75rem" },
                              children: [],
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Title",
                          props: { order: 2, ta: "center", children: "Welcome back" },
                        },
                        {
                          id: generateId(),
                          type: "Text",
                          props: {
                            c: "dimmed",
                            ta: "center",
                            size: "sm",
                            children: "Sign in to your account to continue",
                          },
                        },
                      ],
                    },

                    // Social Login
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "sm" },
                      children: [
                        {
                          id: generateId(),
                          type: "Button",
                          props: {
                            variant: "default",
                            fullWidth: true,
                            leftSection: {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconBrandGoogle", size: "1.1rem" },
                              children: [],
                            },
                            children: "Continue with Google",
                          },
                        },
                        {
                          id: generateId(),
                          type: "Button",
                          props: {
                            variant: "default",
                            fullWidth: true,
                            leftSection: {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconBrandGithub", size: "1.1rem" },
                              children: [],
                            },
                            children: "Continue with GitHub",
                          },
                        },
                      ],
                    },

                    // Divider
                    {
                      id: generateId(),
                      type: "Divider",
                      props: { label: "Or continue with email", labelPosition: "center" },
                    },

                    // Form
                    {
                      id: generateId(),
                      type: "Stack",
                      props: { gap: "md" },
                      children: [
                        {
                          id: generateId(),
                          type: "TextInput",
                          props: {
                            label: "Email",
                            placeholder: "your@email.com",
                            size: "md",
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
                          type: "PasswordInput",
                          props: {
                            label: "Password",
                            placeholder: "Your password",
                            size: "md",
                            leftSection: {
                              id: generateId(),
                              type: "TablerIcon",
                              props: { icon: "IconLock", size: "1rem" },
                              children: [],
                            },
                          },
                        },
                        {
                          id: generateId(),
                          type: "Group",
                          props: { justify: "space-between" },
                          children: [
                            {
                              id: generateId(),
                              type: "Checkbox",
                              props: { label: "Remember me", size: "sm" },
                            },
                            {
                              id: generateId(),
                              type: "Anchor",
                              props: { href: "#", size: "sm", children: "Forgot password?" },
                            },
                          ],
                        },
                        {
                          id: generateId(),
                          type: "Button",
                          props: { fullWidth: true, size: "md", children: "Sign in" },
                        },
                      ],
                    },

                    // Footer
                    {
                      id: generateId(),
                      type: "Group",
                      props: { justify: "center", gap: "xs" },
                      children: [
                        {
                          id: generateId(),
                          type: "Text",
                          props: { size: "sm", c: "dimmed", children: "Don't have an account?" },
                        },
                        {
                          id: generateId(),
                          type: "Anchor",
                          props: { href: "#", size: "sm", fw: "500", children: "Sign up" },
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

export const authLoginTemplate: PageTemplate = {
  id: "auth-login",
  name: "Authentication",
  description: "Login page with social providers and email form",
  category: "forms",
  icon: "IconLogin",
  nodes: createAuthLoginNodes(),
};
