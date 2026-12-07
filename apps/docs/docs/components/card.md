---
sidebar_position: 2
sidebar_label: "Card"
---

# Card

Card is a Mantine component. It is a container with optional shadow, border and padding. Add it from **Add Component** in the page editor, then add its content with **Add child**. The [Mantine Card documentation](https://mantine.dev/core/card/) describes each prop in more detail.

## Card props

| Prop | Values | Notes |
|------|--------|-------|
| `shadow` | `xs`, `sm`, `md`, `lg`, `xl` | The size of the shadow. |
| `radius` | `xs`, `sm`, `md`, `lg`, `xl` | The corner radius. |
| `padding` | `xs`, `sm`, `md`, `lg`, `xl` | The space inside the card. |
| `withBorder` | On or off | Adds a border. Off by default. |

## Card.Section

A Card.Section is a full-width part of the card, such as an image or a footer. Add it as a child of the card.

| Prop | Values | Notes |
|------|--------|-------|
| `inheritPadding` | On or off | Applies the card's padding inside the section. Off by default. |
| `withBorder` | On or off | Adds a border to the section. Off by default. |

To make an image reach the edges of the card, put it in a Card.Section.

## Layouts

- **Plain card.** Put text and buttons directly in the card.
- **Card with an image.** Put the image in a Card.Section at the top, then the text below it.

The card follows the light or dark color scheme of the page.
