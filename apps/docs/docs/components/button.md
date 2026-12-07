---
sidebar_position: 1
sidebar_label: "Button"
---

# Button

Button is a Mantine component. Add it from **Add Component** in the page editor, then edit it in the inspector. The [Mantine Button documentation](https://mantine.dev/core/button/) describes each prop in more detail.

## Props in the inspector

| Prop | Values | Notes |
|------|--------|-------|
| `children` | Text | The label of the button. |
| `leftSection`, `rightSection` | Content | Content before or after the label, such as an icon. |
| `variant` | `filled`, `light`, `outline`, `subtle`, `default`, `transparent`, `white`, `gradient` | The visual style. Mantine's default is `filled`. |
| `gradient` | Gradient | Used by the `gradient` variant. |
| `color` | Theme color, such as `blue` or `red` | Mantine's default is the primary color of the theme. |
| `size` | `xs`, `sm`, `md`, `lg`, `xl` | The size of the button. |
| `radius` | `xs`, `sm`, `md`, `lg`, `xl` | The corner radius. |
| `fullWidth` | On or off | Stretches the button to the full width of its container. Off by default. |
| `disabled` | On or off | Disables the button. Off by default. |
| `loading` | On or off | Shows a loader in place of the label. Off by default. |

## Variants

- **Filled** has a solid background in the color. Use it for the main action.
- **Light** has a soft background and colored text. Use it for secondary actions.
- **Outline** has a colored border and no background.
- **Subtle** has colored text and no border or background.
- **Default** uses the neutral colors of the theme.
- **Transparent** has no background and no border.
- **White** has a white background.
- **Gradient** uses the `gradient` prop.

## Theme

The default color and the default radius come from the theme. Change them in the theme editor: **Primary Color** in **Colors**, and **Default Radius** in **Borders & Shadows**.

:::tip
Use `light` for secondary actions and `filled` for the main action on a page.
:::
