/**
 * Form sections: contact form, newsletter sign-up and sign-in. Inputs carry labels and
 * placeholders; no submit handler is wired, so the sections render as static examples.
 */

import { Icon, L, N } from "./build";
import type { SectionTemplate } from "./types";

const contactForm: SectionTemplate = {
  id: "contact-form",
  category: "forms",
  name: L("Contact form", "Formulario de contacto"),
  description: L(
    "Name, email and message with a send button",
    "Nombre, email y mensaje con botón de enviar",
  ),
  icon: "IconMail",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "sm" }, [
      N("Card", { padding: "xl", radius: "md", withBorder: true, shadow: "sm" }, [
        N("Stack", { gap: "md" }, [
          N("Stack", { gap: 4 }, [
            N("Title", { order: 3, children: L("Get in touch", "Escribinos") }),
            N("Text", {
              size: "sm",
              c: "dimmed",
              children: L(
                "We usually reply within one working day.",
                "Solemos responder en un día hábil.",
              ),
            }),
          ]),
          N("SimpleGrid", { cols: { base: 1, sm: 2 }, spacing: "md" }, [
            N("TextInput", {
              label: L("First name", "Nombre"),
              placeholder: "Ana",
              withAsterisk: true,
            }),
            N("TextInput", {
              label: L("Last name", "Apellido"),
              placeholder: "García",
            }),
          ]),
          N("TextInput", {
            label: "Email",
            placeholder: "you@example.com",
            type: "email",
            withAsterisk: true,
          }),
          N("Textarea", {
            label: "Message",
            placeholder: "Tell us what you are building",
            minRows: 4,
          }),
          N("Button", {
            fullWidth: true,
            radius: "md",
            rightSection: Icon("IconSend", { size: "1rem" }),
            children: L("Send message", "Enviar mensaje"),
          }),
        ]),
      ]),
    ]),
  ]),
};

const newsletterInline: SectionTemplate = {
  id: "newsletter-inline",
  category: "forms",
  name: L("Newsletter", "Newsletter"),
  description: L(
    "Inline email sign-up for a mailing list",
    "Alta inline de email para una lista de correo",
  ),
  icon: "IconMailFast",
  draft: N("Box", { py: 48, px: "md" }, [
    N("Container", { size: "lg" }, [
      N("Paper", { withBorder: true, radius: "md", p: "xl" }, [
        N("Group", { justify: "space-between", align: "center", wrap: "wrap", gap: "lg" }, [
          N("Stack", { gap: 4, maw: 420 }, [
            N("Title", { order: 3, children: L("Stay in the loop", "Enterate primero") }),
            N("Text", {
              size: "sm",
              c: "dimmed",
              children: L(
                "One email a month with what shipped. Unsubscribe anytime.",
                "Un mail por mes con lo que salió. Te das de baja cuando quieras.",
              ),
            }),
          ]),
          N("Group", { gap: "xs", wrap: "nowrap", w: { base: "100%", sm: 380 } }, [
            N("TextInput", {
              type: "email",
              placeholder: "you@example.com",
              "aria-label": L("Email address", "Dirección de email"),
              leftSection: Icon("IconAt", { size: "1rem" }),
              style: { flex: 1 },
            }),
            N("Button", {
              radius: "md",
              leftSection: Icon("IconMail", { size: "1rem" }),
              children: L("Subscribe", "Suscribirme"),
            }),
          ]),
        ]),
      ]),
    ]),
  ]),
};

const authSignIn: SectionTemplate = {
  id: "auth-sign-in",
  category: "forms",
  name: L("Sign-in form", "Formulario de ingreso"),
  description: L(
    "Email, password, remember me and a link to sign up",
    "Email, contraseña, recordarme y un enlace para registrarse",
  ),
  icon: "IconLogin",
  draft: N("Box", { py: 64, px: "md" }, [
    N("Container", { size: "xs" }, [
      N("Paper", { withBorder: true, radius: "md", p: "xl", shadow: "md" }, [
        N("Stack", { gap: "md" }, [
          N("Stack", { gap: 4, align: "center" }, [
            N("Title", { order: 2, ta: "center", children: L("Welcome back", "Qué bueno verte") }),
            N("Text", {
              size: "sm",
              c: "dimmed",
              ta: "center",
              children: L("Sign in to keep building.", "Ingresá para seguir armando."),
            }),
          ]),
          N("TextInput", {
            label: "Email",
            placeholder: "you@example.com",
            type: "email",
            withAsterisk: true,
          }),
          N("PasswordInput", {
            label: L("Password", "Contraseña"),
            placeholder: "••••••••",
            withAsterisk: true,
          }),
          N("Group", { justify: "space-between" }, [
            N("Checkbox", { label: L("Remember me", "Recordarme"), size: "sm" }),
            N("Anchor", {
              href: "#",
              size: "sm",
              children: L("Forgot password?", "¿Olvidaste la contraseña?"),
            }),
          ]),
          N("Button", { fullWidth: true, radius: "md", children: L("Sign in", "Entrar") }),
          N("Text", {
            size: "sm",
            ta: "center",
            c: "dimmed",
            children: L("No account yet? Sign up", "¿Todavía no tenés cuenta? Registrate"),
          }),
        ]),
      ]),
    ]),
  ]),
};

export const formSections: SectionTemplate[] = [contactForm, newsletterInline, authSignIn];
