import { z } from "zod";

const VALID_BREAKPOINT_KEYS = ["xs", "sm", "md", "lg", "xl"] as const;
const VALID_BREAKPOINT_SET = new Set<string>(VALID_BREAKPOINT_KEYS);

/**
 * Color scale: minimum 10 colors.
 */
const MantineColorScaleSchema = z
  .array(z.string().min(1, "Color string cannot be empty"))
  .min(10, "Each color scale must contain at least 10 colors");

/**
 * colors: { [colorName: string]: string[] }
 */
export const MantineColorsSchema = z.record(
  z.string().min(1, "Color name cannot be empty"),
  MantineColorScaleSchema,
);

/**
 * primaryShade:
 * - number 0–9
 * - or { light: 0–9, dark: 0–9 }
 */
export const MantinePrimaryShadeSchema = z.union([
  z
    .number()
    .int("primaryShade must be an integer")
    .min(0, "primaryShade must be between 0 and 9")
    .max(9, "primaryShade must be between 0 and 9"),

  z.object({
    light: z
      .number()
      .int("primaryShade.light must be an integer")
      .min(0, "primaryShade.light must be between 0 and 9")
      .max(9, "primaryShade.light must be between 0 and 9"),

    dark: z
      .number()
      .int("primaryShade.dark must be an integer")
      .min(0, "primaryShade.dark must be between 0 and 9")
      .max(9, "primaryShade.dark must be between 0 and 9"),
  }),
]);

/**
 * Gradient: used in defaultGradient
 */
export const MantineGradientSchema = z.object({
  from: z.string().min(1, "`from` cannot be empty"),

  to: z.string().min(1, "`to` cannot be empty"),

  deg: z.number().optional(),
});

/**
 * HeadingStyle: h1–h6 style object
 */
export const MantineHeadingStyleSchema = z.object({
  fontSize: z.union([z.string().min(1, "fontSize cannot be empty"), z.number()]).optional(),

  lineHeight: z.union([z.string().min(1, "lineHeight cannot be empty"), z.number()]).optional(),

  fontWeight: z.union([z.string().min(1, "fontWeight cannot be empty"), z.number()]).optional(),
});

/**
 * headings
 */
export const MantineHeadingsSchema = z.object({
  fontFamily: z.string().optional(),

  fontWeight: z.union([z.string(), z.number()]).optional(),

  textWrap: z.enum(["wrap", "nowrap", "balance", "pretty", "stable"]).optional(),

  sizes: z
    .object({
      h1: MantineHeadingStyleSchema.optional(),
      h2: MantineHeadingStyleSchema.optional(),
      h3: MantineHeadingStyleSchema.optional(),
      h4: MantineHeadingStyleSchema.optional(),
      h5: MantineHeadingStyleSchema.optional(),
      h6: MantineHeadingStyleSchema.optional(),
    })
    .partial()
    .optional(),
});

/**
 * Token maps with XS–XL keys validation
 * Used for: radius, spacing, fontSizes, lineHeights, breakpoints
 */
const MantineTokenMapWithBreakpoints = z
  .record(z.string(), z.union([z.number(), z.string().min(1, "Token string cannot be empty")]))
  .superRefine((obj, ctx) => {
    for (const key of Object.keys(obj)) {
      if (!VALID_BREAKPOINT_SET.has(key)) {
        ctx.addIssue({
          code: "custom",
          message: `Invalid key "${key}". Allowed keys: xs, sm, md, lg, xl`,
          path: [key],
        });
      }
    }
  });

/**
 * cursorType
 */
const MantineCursorTypeSchema = z.enum(["default", "pointer"]);

/**
 * focusRing
 */
const MantineFocusRingSchema = z.enum(["auto", "always", "never"]);

/**
 * cornerShape: CSS corner-shape property for rounded corners
 * Values: round, squircle, bevel, scoop, notch, or superellipse(n)
 */
const CornerShapeSchema = z
  .string()
  .refine(
    (val) => {
      // Valid presets
      const presets = ["round", "squircle", "bevel", "scoop", "notch", "square"];
      if (presets.includes(val)) return true;
      // Valid superellipse function
      const superMatch = val.match(/^superellipse\(([-\d.]+)\)$/);
      if (superMatch) return true;
      return false;
    },
    {
      message:
        "cornerShape must be one of: round, squircle, bevel, scoop, notch, square, or superellipse(n)",
    },
  )
  .optional();

/**
 * MAIN THEME OVERRIDE SCHEMA (serializable)
 * Everything optional, to be merged with DEFAULT_THEME.
 */
export const MantineThemeOverrideSchema = z
  .object({
    focusRing: MantineFocusRingSchema.optional(),

    scale: z.number().optional(),

    fontSmoothing: z.boolean().optional(),

    white: z.string().optional(),

    black: z.string().optional(),

    colors: MantineColorsSchema.optional(),

    primaryShade: MantinePrimaryShadeSchema.optional(),

    primaryColor: z.string().optional(),

    autoContrast: z.boolean().optional(),

    luminanceThreshold: z.number().optional(),

    fontFamily: z.string().optional(),

    fontFamilyMonospace: z.string().optional(),

    headings: MantineHeadingsSchema.optional(),

    radius: MantineTokenMapWithBreakpoints.optional(),
    defaultRadius: z
      .union([z.string().min(1, "defaultRadius cannot be an empty string"), z.number()])
      .optional(),
    spacing: MantineTokenMapWithBreakpoints.optional(),
    fontSizes: MantineTokenMapWithBreakpoints.optional(),
    lineHeights: MantineTokenMapWithBreakpoints.optional(),
    // Mantine 9 default theme ships fontWeights (regular, medium, bold); keys are free-form
    fontWeights: z
      .record(z.string(), z.union([z.string().min(1, "Font weight cannot be empty"), z.number()]))
      .optional(),
    breakpoints: MantineTokenMapWithBreakpoints.optional(),

    shadows: z.record(z.string(), z.string().min(1, "Shadow value cannot be empty")).optional(),

    respectReducedMotion: z.boolean().optional(),

    cursorType: MantineCursorTypeSchema.optional(),

    defaultGradient: MantineGradientSchema.optional(),

    // Custom extension: CSS corner-shape for modern browsers
    cornerShape: CornerShapeSchema,
  })
  .strict();

export type MantineThemeOverride = z.infer<typeof MantineThemeOverrideSchema>;
