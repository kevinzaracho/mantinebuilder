/**
 * Theme Templates
 *
 * Pre-built theme templates that users can select when creating a new theme.
 * Each template includes theme configuration compatible with Mantine's theme structure.
 *
 * IMPORTANT: All colors use original Mantine color names with exactly 10 shades (0-9).
 * Colors go from lightest (0) to darkest (9).
 *
 * Mantine default colors: dark, gray, red, pink, grape, violet, indigo, blue, cyan, teal, green, lime, yellow, orange
 */

import type { MantineThemeOverride } from "@mantine/core";

export interface ThemeTemplate {
  id: string;
  name: string;
  description: string;
  category: "default" | "modern" | "classic" | "vibrant" | "custom";
  icon: string; // Tabler icon name
  preview: {
    primaryColor: string;
    backgroundColor: string;
    textColor: string;
  };
  theme: MantineThemeOverride | null; // null means use DEFAULT_THEME
}

/**
 * Mantine Default - The official default theme
 */
const mantineDefaultTemplate: ThemeTemplate = {
  id: "mantine-default",
  name: "Mantine Default",
  description: "The official Mantine default theme with blue primary color",
  category: "default",
  icon: "IconPalette",
  preview: {
    primaryColor: "#228be6",
    backgroundColor: "#ffffff",
    textColor: "#212529",
  },
  theme: null, // Uses DEFAULT_THEME
};

/**
 * Nord Theme
 * Arctic, north-bluish color palette - https://nordtheme.com
 * Polar Night + Snow Storm + Frost colors
 */
const nordTemplate: ThemeTemplate = {
  id: "nord",
  name: "Nord",
  description: "Arctic, north-bluish color palette designed for clean and uncluttered UI",
  category: "modern",
  icon: "IconWaveSine",
  preview: {
    primaryColor: "#88C0D0",
    backgroundColor: "#ECEFF4",
    textColor: "#2E3440",
  },
  theme: {
    primaryColor: "cyan",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "md",
    cursorType: "pointer",
    colors: {
      // Nord Frost - Cyan (H=193°)
      cyan: [
        "#F2F8F9",
        "#E0F0F3",
        "#C5E3E8",
        "#A6D3DB",
        "#85C1CC",
        "#64AEBB",
        "#4A99A8",
        "#3D8494",
        "#316E7D",
        "#265866",
      ],
      // Nord Frost - Teal (H=179°)
      teal: [
        "#F2F8F8",
        "#E0EFEF",
        "#C5E1E1",
        "#A7D1D0",
        "#88BFBE",
        "#69ACAB",
        "#4E9796",
        "#408180",
        "#346A6A",
        "#285454",
      ],
      // Nord Frost - Blue (H=213°)
      blue: [
        "#F2F5F8",
        "#E1E9F0",
        "#C8D6E4",
        "#ACC1D5",
        "#8DAAC4",
        "#6E92B2",
        "#5279A0",
        "#446889",
        "#375672",
        "#2B455B",
      ],
      // Nord Polar Night - Dark
      dark: [
        "#ECEFF4",
        "#E5E9F0",
        "#D8DEE9",
        "#C8CED9",
        "#B0B8C4",
        "#8891A0",
        "#5C6370",
        "#434C5E",
        "#3B4252",
        "#2E3440",
      ],
      // Nord Snow Storm - Gray
      gray: [
        "#F7F8FA",
        "#ECEFF4",
        "#E5E9F0",
        "#D8DEE9",
        "#C8CED9",
        "#A8B0BE",
        "#6B7280",
        "#5A6270",
        "#4C566A",
        "#3B4252",
      ],
      // Nord Aurora - Red (H=354°)
      red: [
        "#FBF2F3",
        "#F6E0E2",
        "#EEC5C8",
        "#E4A6AB",
        "#D8858C",
        "#CB646D",
        "#BF4B55",
        "#A33F48",
        "#86343B",
        "#6A292F",
      ],
      // Nord Aurora - Orange (H=14°)
      orange: [
        "#FBF5F2",
        "#F6E6DE",
        "#EECFC2",
        "#E4B5A2",
        "#D9997F",
        "#CC7C5C",
        "#BF6340",
        "#A35336",
        "#86442D",
        "#6A3624",
      ],
      // Nord Aurora - Yellow (H=40°)
      yellow: [
        "#FDF9F0",
        "#FAF0D9",
        "#F5E3B8",
        "#EFD493",
        "#E8C36C",
        "#E0B044",
        "#D99B1F",
        "#BA841A",
        "#996C16",
        "#785512",
      ],
      // Nord Aurora - Green (H=92°)
      green: [
        "#F6F8F4",
        "#E9EFE3",
        "#D6E2CB",
        "#C0D4B0",
        "#A8C492",
        "#8FB374",
        "#78A05A",
        "#648A4B",
        "#52723D",
        "#415B30",
      ],
      // Nord Aurora - Violet (H=311°)
      violet: [
        "#F8F4F7",
        "#EFE4EB",
        "#E2CCDB",
        "#D3B2C9",
        "#C295B5",
        "#B077A0",
        "#9D5D8A",
        "#864D75",
        "#6E3F60",
        "#57324C",
      ],
      // Nord Aurora - Pink (H=311°)
      pink: [
        "#F9F3F6",
        "#F1E3EA",
        "#E5CCDA",
        "#D7B2C8",
        "#C795B4",
        "#B6779F",
        "#A35C88",
        "#8C4D73",
        "#733F5E",
        "#5B324A",
      ],
      // Nord Indigo (H=213°)
      indigo: [
        "#F2F4F8",
        "#E1E6F0",
        "#C8D2E4",
        "#ACBBD5",
        "#8DA2C4",
        "#6E88B2",
        "#526FA0",
        "#445C89",
        "#374A72",
        "#2B395B",
      ],
      // Nord Grape (H=311°)
      grape: [
        "#F7F3F6",
        "#EDE2E9",
        "#DFC8D8",
        "#CFACC5",
        "#BD8EB0",
        "#AA6F9A",
        "#955383",
        "#7F466F",
        "#68395B",
        "#522D47",
      ],
      // Nord Lime (H=92°)
      lime: [
        "#F5F8F2",
        "#E8EFE0",
        "#D4E2C6",
        "#BDD3A9",
        "#A4C38A",
        "#8AB26A",
        "#729F4E",
        "#5F8941",
        "#4E7135",
        "#3E5A2A",
      ],
    },
    fontFamily: "inter",
    headings: {
      fontFamily: "inter",
      fontWeight: "700",
    },
    defaultGradient: {
      from: "cyan",
      to: "blue",
      deg: 45,
    },
  },
};

/**
 * Dracula Theme
 * Dark elegant theme - https://draculatheme.com
 * Background #282A36, Purple #BD93F9, Pink #FF79C6, Cyan #8BE9FD
 */
const draculaTemplate: ThemeTemplate = {
  id: "dracula",
  name: "Dracula",
  description: "A dark theme for code editors with vibrant colors",
  category: "modern",
  icon: "IconMoon",
  preview: {
    primaryColor: "#BD93F9",
    backgroundColor: "#282A36",
    textColor: "#F8F8F2",
  },
  theme: {
    primaryColor: "violet",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "lg",
    cursorType: "pointer",
    colors: {
      // Dracula Violet/Purple (H=265°)
      violet: [
        "#F7F3FD",
        "#EDE2FB",
        "#DCC8F7",
        "#C9AAF3",
        "#B389EE",
        "#9C66E8",
        "#8447E3",
        "#7139C7",
        "#5E2DA8",
        "#4C2489",
      ],
      // Dracula Pink (H=326°)
      pink: [
        "#FEF2F8",
        "#FDE0F0",
        "#FBC5E3",
        "#F8A5D5",
        "#F582C4",
        "#F05CB1",
        "#E63B9E",
        "#C62F87",
        "#A32670",
        "#801E59",
      ],
      // Dracula Cyan (H=191°)
      cyan: [
        "#F0FAFB",
        "#DBF3F6",
        "#B8E8EF",
        "#90DBE6",
        "#65CCDC",
        "#3BBBCE",
        "#1AA8BC",
        "#168FA1",
        "#127584",
        "#0E5C68",
      ],
      // Dracula Green (H=135°)
      green: [
        "#F0FDF3",
        "#DAF9E2",
        "#B5F3C8",
        "#8BEAAB",
        "#5EDF8C",
        "#31D16C",
        "#10C050",
        "#0EA544",
        "#0C8839",
        "#0A6B2E",
      ],
      // Dracula Yellow (H=65°)
      yellow: [
        "#FDFDE9",
        "#FAFACC",
        "#F5F5A1",
        "#EFEF73",
        "#E8E744",
        "#DFDB16",
        "#C9C513",
        "#AAA710",
        "#8B890D",
        "#6D6B0B",
      ],
      // Dracula Orange (H=31°)
      orange: [
        "#FEF7EF",
        "#FDECD8",
        "#FBDAB6",
        "#F8C590",
        "#F5AD66",
        "#F0933C",
        "#E87918",
        "#C66715",
        "#A35512",
        "#80430E",
      ],
      // Dracula Red (H=0°)
      red: [
        "#FEF2F2",
        "#FDE0E0",
        "#FBC5C5",
        "#F8A5A5",
        "#F48282",
        "#EE5C5C",
        "#E53B3B",
        "#C52F2F",
        "#A32626",
        "#801E1E",
      ],
      // Dracula Dark (backgrounds)
      dark: [
        "#F8F8F2",
        "#E6E6E0",
        "#C8C8C2",
        "#A8A8A2",
        "#888888",
        "#6272A4",
        "#44475A",
        "#383A59",
        "#282A36",
        "#21222C",
      ],
      // Dracula Gray
      gray: [
        "#F8F8F2",
        "#E8E8E4",
        "#D0D0CC",
        "#B8B8B4",
        "#A0A0A0",
        "#6272A4",
        "#5A5D70",
        "#44475A",
        "#383A59",
        "#282A36",
      ],
      // Dracula Blue (from Comment)
      blue: [
        "#F3F5FA",
        "#E4E8F3",
        "#C9D0E6",
        "#ABB6D7",
        "#8A99C6",
        "#687BB4",
        "#4E60A0",
        "#42528A",
        "#374474",
        "#2C375E",
      ],
      // Dracula Indigo
      indigo: [
        "#F4F3FB",
        "#E7E4F6",
        "#CFC8ED",
        "#B4A9E2",
        "#9788D6",
        "#7966C9",
        "#5E49BA",
        "#503DA0",
        "#423285",
        "#35286A",
      ],
      // Dracula Grape
      grape: [
        "#F8F3FC",
        "#EFE3F8",
        "#DFC8F0",
        "#CDAAE7",
        "#B98ADC",
        "#A468D0",
        "#8D4AC2",
        "#783EA6",
        "#633389",
        "#4F296D",
      ],
      // Dracula Teal
      teal: [
        "#F0FBF8",
        "#DCF6F0",
        "#B5EDE0",
        "#8AE2CE",
        "#5CD5BA",
        "#30C6A5",
        "#13B58F",
        "#109A7A",
        "#0D7F65",
        "#0A6450",
      ],
      // Dracula Lime
      lime: [
        "#F5FCF0",
        "#E8F9DC",
        "#CFF2B3",
        "#B3E987",
        "#95DE59",
        "#76D12C",
        "#5BC212",
        "#4DA60F",
        "#40890D",
        "#336C0A",
      ],
    },
    fontFamily: "dm-sans",
    headings: {
      fontFamily: "dm-sans",
      fontWeight: "600",
    },
    shadows: {
      xs: "0 1px 2px rgba(189, 147, 249, 0.08)",
      sm: "0 1px 3px rgba(189, 147, 249, 0.12)",
      md: "0 4px 6px rgba(189, 147, 249, 0.12)",
      lg: "0 10px 15px rgba(189, 147, 249, 0.12)",
      xl: "0 20px 25px rgba(189, 147, 249, 0.12)",
    },
    defaultGradient: {
      from: "violet",
      to: "pink",
      deg: 135,
    },
  },
};

/**
 * Catppuccin Mocha
 * Soothing pastel theme - https://catppuccin.com
 * Green #A6E3A1, Teal #94E2D5, Base #1E1E2E
 */
const catppuccinTemplate: ThemeTemplate = {
  id: "catppuccin",
  name: "Catppuccin",
  description: "Soothing pastel theme for the high-spirited!",
  category: "modern",
  icon: "IconLeaf",
  preview: {
    primaryColor: "#A6E3A1",
    backgroundColor: "#1E1E2E",
    textColor: "#CDD6F4",
  },
  theme: {
    primaryColor: "teal",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "md",
    cursorType: "pointer",
    colors: {
      // Catppuccin Teal (H=170°)
      teal: [
        "#F1FBFA",
        "#DEF5F2",
        "#C3ECE6",
        "#A4E1D8",
        "#82D3C8",
        "#5FC4B7",
        "#42B3A4",
        "#38998C",
        "#2E7E73",
        "#25635B",
      ],
      // Catppuccin Green (H=115°)
      green: [
        "#F3FBF3",
        "#E2F6E1",
        "#CBEDCA",
        "#B0E2AF",
        "#93D591",
        "#75C673",
        "#5AB658",
        "#4C9C4A",
        "#3F803D",
        "#326530",
      ],
      // Catppuccin Cyan/Sky (H=189°)
      cyan: [
        "#F0FAFC",
        "#DBF2F7",
        "#B9E6F0",
        "#92D7E7",
        "#68C6DC",
        "#3EB4CF",
        "#1DA0C0",
        "#1889A4",
        "#147187",
        "#105A6A",
      ],
      // Catppuccin Blue (H=217°)
      blue: [
        "#F3F6FE",
        "#E2EBFC",
        "#C9D8F9",
        "#ACC2F5",
        "#8CAAEF",
        "#6A90E8",
        "#4C76E0",
        "#4064C1",
        "#35529F",
        "#2B417D",
      ],
      // Catppuccin Sapphire/Indigo
      indigo: [
        "#F2F7FC",
        "#E0EDFA",
        "#C3DCF5",
        "#A2C9EF",
        "#7EB4E8",
        "#599EDF",
        "#3A87D4",
        "#3173B5",
        "#295F95",
        "#214B75",
      ],
      // Catppuccin Violet/Mauve (H=267°)
      violet: [
        "#F8F3FD",
        "#EFE3FB",
        "#E1C9F7",
        "#D1ABF2",
        "#BE89ED",
        "#A966E6",
        "#9347E0",
        "#7D3BC2",
        "#6730A1",
        "#522781",
      ],
      // Catppuccin Grape (Mauve variant)
      grape: [
        "#F9F3FC",
        "#F1E3F8",
        "#E4C9F2",
        "#D5ABEA",
        "#C48AE1",
        "#B268D6",
        "#9E4AC9",
        "#873EAC",
        "#70338E",
        "#592870",
      ],
      // Catppuccin Pink (H=316°)
      pink: [
        "#FDF3FA",
        "#FAE2F2",
        "#F5C6E5",
        "#EEA7D5",
        "#E684C3",
        "#DD60AF",
        "#D2419A",
        "#B43784",
        "#942E6D",
        "#752556",
      ],
      // Catppuccin Red (H=343°)
      red: [
        "#FDF2F4",
        "#FAE0E5",
        "#F5C4CF",
        "#EFA4B5",
        "#E78199",
        "#DE5C7C",
        "#D43C62",
        "#B63253",
        "#962944",
        "#762136",
      ],
      // Catppuccin Orange/Peach (H=23°)
      orange: [
        "#FEF6F1",
        "#FCE9DC",
        "#F9D4BC",
        "#F5BC98",
        "#F0A172",
        "#EA844A",
        "#E26826",
        "#C25820",
        "#9F491A",
        "#7D3A15",
      ],
      // Catppuccin Yellow (H=41°)
      yellow: [
        "#FEFBF2",
        "#FCF4DC",
        "#F9E8BC",
        "#F5D998",
        "#F0C872",
        "#EAB44A",
        "#E29E26",
        "#C28720",
        "#9F6F1A",
        "#7D5715",
      ],
      // Catppuccin Dark (Mocha base)
      dark: [
        "#CDD6F4",
        "#BAC2DE",
        "#A6ADC8",
        "#9399B2",
        "#7F849C",
        "#6C7086",
        "#585B70",
        "#45475A",
        "#313244",
        "#1E1E2E",
      ],
      // Catppuccin Gray (Overlay)
      gray: [
        "#CDD6F4",
        "#BAC2DE",
        "#A6ADC8",
        "#9399B2",
        "#7F849C",
        "#6C7086",
        "#585B70",
        "#45475A",
        "#313244",
        "#1E1E2E",
      ],
      // Catppuccin Lime
      lime: [
        "#F5FAF0",
        "#E8F4DC",
        "#D2E9B7",
        "#BADC90",
        "#A0CD67",
        "#85BC3F",
        "#6DA91E",
        "#5D9119",
        "#4D7815",
        "#3D5F11",
      ],
    },
    fontFamily: "nunito",
    headings: {
      fontFamily: "nunito",
      fontWeight: "700",
    },
    defaultGradient: {
      from: "teal",
      to: "green",
      deg: 45,
    },
  },
};

/**
 * Solarized
 * Classic warm theme by Ethan Schoonover - https://ethanschoonover.com/solarized
 * Orange #CB4B16, Yellow #B58900, Base #FDF6E3
 */
const solarizedTemplate: ThemeTemplate = {
  id: "solarized",
  name: "Solarized",
  description: "Precision colors for machines and people",
  category: "vibrant",
  icon: "IconSunset",
  preview: {
    primaryColor: "#CB4B16",
    backgroundColor: "#FDF6E3",
    textColor: "#657B83",
  },
  theme: {
    primaryColor: "orange",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "lg",
    cursorType: "pointer",
    colors: {
      // Solarized Orange (H=18°)
      orange: [
        "#FEF5F1",
        "#FCE6D7",
        "#F9CFB1",
        "#F5B588",
        "#F0985C",
        "#EA7930",
        "#E15C0C",
        "#C14F0A",
        "#9E4109",
        "#7C3307",
      ],
      // Solarized Yellow (H=45°)
      yellow: [
        "#FEFBEF",
        "#FCF5D2",
        "#FAEBA8",
        "#F7DF7A",
        "#F3D14B",
        "#EEC21E",
        "#E4B104",
        "#C39804",
        "#A07D03",
        "#7D6203",
      ],
      // Solarized Red (H=1°)
      red: [
        "#FBF3F2",
        "#F6E1DE",
        "#EEC8C3",
        "#E4ABA4",
        "#D98B83",
        "#CC6A60",
        "#BD4D42",
        "#A24139",
        "#85362F",
        "#682B25",
      ],
      // Solarized Magenta/Pink (H=331°)
      pink: [
        "#FCF2F6",
        "#F8E0EB",
        "#F2C6DB",
        "#EBA9C8",
        "#E289B3",
        "#D7689C",
        "#CA4A84",
        "#AD3F71",
        "#8E345D",
        "#6F2949",
      ],
      // Solarized Violet (H=237°)
      violet: [
        "#F4F4FA",
        "#E6E5F3",
        "#D2D0E9",
        "#BCB8DD",
        "#A39ECF",
        "#8984C0",
        "#706CAF",
        "#605C96",
        "#4F4C7B",
        "#3F3D61",
      ],
      // Solarized Blue (H=205°)
      blue: [
        "#F1F7FC",
        "#DCEDF8",
        "#BFDFF3",
        "#9ECFED",
        "#7ABDE5",
        "#56A9DC",
        "#3894D1",
        "#2F7EB4",
        "#276894",
        "#1F5274",
      ],
      // Solarized Cyan (H=175°)
      cyan: [
        "#F0FAF9",
        "#DCF3F0",
        "#BFE9E4",
        "#9EDDD5",
        "#7ACFC5",
        "#56BFB3",
        "#38AE9F",
        "#309588",
        "#287A70",
        "#206058",
      ],
      // Solarized Green (H=68°)
      green: [
        "#F8FAF0",
        "#EEF4D6",
        "#E0ECB0",
        "#D0E286",
        "#BED65A",
        "#AAC830",
        "#94B80E",
        "#7F9E0C",
        "#68820A",
        "#526608",
      ],
      // Solarized Teal
      teal: [
        "#F0F9F8",
        "#DCF2EF",
        "#BFE7E2",
        "#9EDBD2",
        "#7ACDC1",
        "#56BDB0",
        "#38AB9D",
        "#309388",
        "#287971",
        "#205F5A",
      ],
      // Solarized Gray (Base tones)
      gray: [
        "#FDF6E3",
        "#EEE8D5",
        "#D5C4A1",
        "#A89984",
        "#839496",
        "#5C6A72",
        "#475258",
        "#3D4547",
        "#073642",
        "#002B36",
      ],
      // Solarized Dark
      dark: [
        "#FDF6E3",
        "#EEE8D5",
        "#D5C9AC",
        "#A89984",
        "#6C7D82",
        "#5C6A72",
        "#475258",
        "#354043",
        "#073642",
        "#002B36",
      ],
      // Solarized Indigo
      indigo: [
        "#F2F4FA",
        "#E2E6F3",
        "#C9CFE7",
        "#AEB6DA",
        "#919BCC",
        "#747FBC",
        "#5A65AB",
        "#4C5692",
        "#3F4778",
        "#33395F",
      ],
      // Solarized Grape
      grape: [
        "#F6F2F9",
        "#EBE1F2",
        "#D8C6E3",
        "#C3A9D3",
        "#AC8AC1",
        "#946AAE",
        "#7C4E99",
        "#6A4283",
        "#57366C",
        "#452B55",
      ],
      // Solarized Lime
      lime: [
        "#F7F9EF",
        "#ECF2D8",
        "#DCE8B5",
        "#C9DC8E",
        "#B5CE65",
        "#9FBE3E",
        "#88AC1C",
        "#749417",
        "#607A13",
        "#4C6010",
      ],
    },
    fontFamily: "poppins",
    headings: {
      fontFamily: "poppins",
      fontWeight: "700",
    },
    defaultGradient: {
      from: "orange",
      to: "yellow",
      deg: 45,
    },
  },
};

/**
 * Tokyo Night
 * Popular VS Code theme - Pink/Magenta focus
 * Magenta #BB9AF7, Pink #F7768E, Background #1A1B26
 */
const tokyoNightTemplate: ThemeTemplate = {
  id: "tokyo-night",
  name: "Tokyo Night",
  description: "A clean, dark theme that celebrates the lights of Tokyo at night",
  category: "vibrant",
  icon: "IconFlower",
  preview: {
    primaryColor: "#F7768E",
    backgroundColor: "#1A1B26",
    textColor: "#C0CAF5",
  },
  theme: {
    primaryColor: "pink",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "xl",
    cursorType: "pointer",
    colors: {
      // Tokyo Night Pink/Red (H=350°)
      pink: [
        "#FEF2F4",
        "#FBE0E4",
        "#F7C5CC",
        "#F2A6B1",
        "#EC8494",
        "#E46076",
        "#DB4159",
        "#BC374C",
        "#9A2D3F",
        "#782432",
      ],
      // Tokyo Night Magenta/Grape (H=268°)
      grape: [
        "#F8F3FE",
        "#EFE3FC",
        "#E0C9F9",
        "#CFABF5",
        "#BB8AF0",
        "#A668EA",
        "#904AE3",
        "#7B3DC4",
        "#6532A2",
        "#502880",
      ],
      // Tokyo Night Violet (H=268°)
      violet: [
        "#F6F3FD",
        "#EBE2FB",
        "#D8C8F6",
        "#C3AAF0",
        "#AB8AE8",
        "#9268DF",
        "#7A4AD4",
        "#683DB6",
        "#563296",
        "#452877",
      ],
      // Tokyo Night Blue (H=220°)
      blue: [
        "#F3F6FE",
        "#E1EAFC",
        "#C7D8FA",
        "#A9C3F7",
        "#88ABF3",
        "#6591EE",
        "#4678E8",
        "#3B66C8",
        "#3154A5",
        "#274382",
      ],
      // Tokyo Night Cyan (H=200°)
      cyan: [
        "#F0F9FF",
        "#DAF1FE",
        "#B7E5FD",
        "#8FD7FB",
        "#64C7F8",
        "#39B5F4",
        "#15A1EE",
        "#128ACB",
        "#0F72A6",
        "#0C5A82",
      ],
      // Tokyo Night Teal
      teal: [
        "#F0FAF9",
        "#DAF4F1",
        "#B5E9E2",
        "#8CDCD0",
        "#60CDBC",
        "#36BDA7",
        "#18AB90",
        "#15927B",
        "#127865",
        "#0F5F50",
      ],
      // Tokyo Night Green (H=86°)
      green: [
        "#F6FAF1",
        "#EAF4DD",
        "#D7E9C1",
        "#C1DBA2",
        "#A9CC81",
        "#90BB5F",
        "#78A843",
        "#669039",
        "#54772F",
        "#435E26",
      ],
      // Tokyo Night Yellow (H=36°)
      yellow: [
        "#FEF9F1",
        "#FCF0DB",
        "#F9E2BC",
        "#F5D199",
        "#F0BD73",
        "#EAA74C",
        "#E2902A",
        "#C27B23",
        "#9F651D",
        "#7D5017",
      ],
      // Tokyo Night Orange (H=22°)
      orange: [
        "#FEF6F0",
        "#FCE9D9",
        "#FAD5B7",
        "#F7BD91",
        "#F4A267",
        "#EF853D",
        "#E86918",
        "#C65915",
        "#A24912",
        "#7F3A0E",
      ],
      // Tokyo Night Red (H=0°)
      red: [
        "#FEF2F2",
        "#FBE0E0",
        "#F7C5C5",
        "#F2A6A6",
        "#EC8484",
        "#E46060",
        "#DB4141",
        "#BC3737",
        "#9A2D2D",
        "#782424",
      ],
      // Tokyo Night Dark
      dark: [
        "#C0CAF5",
        "#A9B1D6",
        "#9099C4",
        "#787EA8",
        "#636A8B",
        "#565F89",
        "#414868",
        "#343B5E",
        "#24283B",
        "#1A1B26",
      ],
      // Tokyo Night Gray
      gray: [
        "#C0CAF5",
        "#A9B1DC",
        "#9298C3",
        "#7B7FAA",
        "#656B91",
        "#505678",
        "#3C415F",
        "#2E3348",
        "#212535",
        "#1A1B26",
      ],
      // Tokyo Night Indigo
      indigo: [
        "#F2F4FD",
        "#E1E5FB",
        "#C5CCF7",
        "#A6B0F2",
        "#8592EC",
        "#6373E5",
        "#4557DD",
        "#3A49BE",
        "#303C9C",
        "#26307A",
      ],
      // Tokyo Night Lime
      lime: [
        "#F7FAF0",
        "#ECF4DB",
        "#DAE9B7",
        "#C5DC8F",
        "#AFCD65",
        "#97BC3D",
        "#80A91C",
        "#6D9118",
        "#5A7814",
        "#475F10",
      ],
    },
    fontFamily: "quicksand",
    headings: {
      fontFamily: "quicksand",
      fontWeight: "600",
    },
    defaultGradient: {
      from: "pink",
      to: "violet",
      deg: 135,
    },
  },
};

/**
 * One Dark Pro
 * Classic Atom/VS Code theme - https://github.com/Binaryify/OneDark-Pro
 * Blue #61AFEF, Cyan #56B6C2, Background #282C34
 */
const oneDarkProTemplate: ThemeTemplate = {
  id: "one-dark-pro",
  name: "One Dark Pro",
  description: "Atom's iconic One Dark theme for VS Code",
  category: "classic",
  icon: "IconBuilding",
  preview: {
    primaryColor: "#61AFEF",
    backgroundColor: "#282C34",
    textColor: "#ABB2BF",
  },
  theme: {
    primaryColor: "blue",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "sm",
    cursorType: "pointer",
    colors: {
      // One Dark Blue (H=207°)
      blue: [
        "#F2F7FD",
        "#DFECFB",
        "#C3DCF8",
        "#A3CAF4",
        "#80B6EF",
        "#5CA0E9",
        "#3D89E2",
        "#3474C3",
        "#2B60A1",
        "#234C7F",
      ],
      // One Dark Cyan (H=187°)
      cyan: [
        "#F1F9FA",
        "#DDF1F4",
        "#C0E5EA",
        "#A0D7DE",
        "#7DC7D1",
        "#5AB5C2",
        "#3DA2B1",
        "#348B98",
        "#2B727D",
        "#225A62",
      ],
      // One Dark Teal
      teal: [
        "#F0F9F7",
        "#DCF1EC",
        "#B8E5DA",
        "#90D7C6",
        "#66C7B0",
        "#3EB69A",
        "#22A383",
        "#1D8C70",
        "#18735C",
        "#135A49",
      ],
      // One Dark Green (H=95°)
      green: [
        "#F5F9F2",
        "#E7F1E0",
        "#D3E5C8",
        "#BCD7AD",
        "#A3C78F",
        "#89B671",
        "#70A356",
        "#5F8C4A",
        "#4E733D",
        "#3E5B30",
      ],
      // One Dark Yellow (H=39°)
      yellow: [
        "#FDFAF1",
        "#FAF2DA",
        "#F6E6BC",
        "#F0D799",
        "#E9C673",
        "#E1B34C",
        "#D79F2A",
        "#B98823",
        "#98701D",
        "#785817",
      ],
      // One Dark Orange (H=29°)
      orange: [
        "#FDF6F0",
        "#FAE8D6",
        "#F5D4B2",
        "#EFBD8A",
        "#E8A35F",
        "#E08835",
        "#D66E15",
        "#B85E12",
        "#974D0F",
        "#773D0C",
      ],
      // One Dark Red (H=355°)
      red: [
        "#FBF2F3",
        "#F5E0E2",
        "#ECC5C9",
        "#E1A6AC",
        "#D5848D",
        "#C8616D",
        "#BA4351",
        "#9F3945",
        "#832F39",
        "#67262E",
      ],
      // One Dark Pink
      pink: [
        "#FCF2F5",
        "#F7E0E8",
        "#EEC5D2",
        "#E4A6BA",
        "#D8849F",
        "#CB6083",
        "#BC4168",
        "#A13758",
        "#842D48",
        "#672439",
      ],
      // One Dark Violet (H=286°)
      violet: [
        "#F7F3F9",
        "#EDE3F1",
        "#DECCE6",
        "#CDB2D9",
        "#BA95CA",
        "#A677BA",
        "#915CA9",
        "#7C4E91",
        "#664078",
        "#51335F",
      ],
      // One Dark Grape
      grape: [
        "#F8F3F9",
        "#EFE3F1",
        "#E0CCE6",
        "#CFB2D9",
        "#BC95CA",
        "#A877BA",
        "#935CA9",
        "#7E4E91",
        "#674078",
        "#52335F",
      ],
      // One Dark Indigo
      indigo: [
        "#F2F3F9",
        "#E1E4F1",
        "#C7CCE5",
        "#AAB1D7",
        "#8A94C7",
        "#6976B6",
        "#4D5AA3",
        "#424C8C",
        "#363F73",
        "#2B325B",
      ],
      // One Dark Dark
      dark: [
        "#ABB2BF",
        "#9DA4B0",
        "#8F96A1",
        "#818892",
        "#5C6370",
        "#4B5263",
        "#3E4451",
        "#323842",
        "#282C34",
        "#21252B",
      ],
      // One Dark Gray
      gray: [
        "#ABB2BF",
        "#9DA4B0",
        "#8F96A1",
        "#818892",
        "#737A83",
        "#656C74",
        "#575E65",
        "#494F56",
        "#3E4451",
        "#282C34",
      ],
      // One Dark Lime
      lime: [
        "#F7FAF0",
        "#ECF4DB",
        "#DAE9B7",
        "#C5DC8F",
        "#AFCD65",
        "#97BC3D",
        "#80A91C",
        "#6D9118",
        "#5A7814",
        "#475F10",
      ],
    },
    fontFamily: "roboto",
    headings: {
      fontFamily: "roboto",
      fontWeight: "600",
    },
    shadows: {
      xs: "0 1px 2px rgba(0, 0, 0, 0.05)",
      sm: "0 1px 3px rgba(0, 0, 0, 0.1)",
      md: "0 4px 6px rgba(0, 0, 0, 0.07)",
      lg: "0 10px 15px rgba(0, 0, 0, 0.07)",
      xl: "0 20px 25px rgba(0, 0, 0, 0.07)",
    },
    defaultGradient: {
      from: "blue",
      to: "cyan",
      deg: 45,
    },
  },
};

/**
 * Gruvbox
 * Retro groove color scheme - https://github.com/morhetz/gruvbox
 * Background #282828, Foreground #EBDBB2, Accent colors warm and earthy
 */
const gruvboxTemplate: ThemeTemplate = {
  id: "gruvbox",
  name: "Gruvbox",
  description: "Retro groove color scheme designed for coding",
  category: "classic",
  icon: "IconLayoutGrid",
  preview: {
    primaryColor: "#928374",
    backgroundColor: "#FBF1C7",
    textColor: "#3C3836",
  },
  theme: {
    primaryColor: "gray",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "sm",
    cursorType: "pointer",
    colors: {
      // Gruvbox Gray (fg/bg tones)
      gray: [
        "#FBF1C7",
        "#EBDBB2",
        "#D5C4A1",
        "#BDAE93",
        "#A89984",
        "#928374",
        "#7C6F64",
        "#665C54",
        "#504945",
        "#3C3836",
      ],
      // Gruvbox Dark
      dark: [
        "#FBF1C7",
        "#EBDBB2",
        "#D5C4A1",
        "#BDAE93",
        "#A89984",
        "#7C6F64",
        "#665C54",
        "#504945",
        "#3C3836",
        "#282828",
      ],
      // Gruvbox Red (H=6°)
      red: [
        "#FBF3F2",
        "#F5E1DE",
        "#ECC8C3",
        "#E1ABA4",
        "#D58B82",
        "#C76A5F",
        "#B84D41",
        "#9D4137",
        "#81362D",
        "#662B24",
      ],
      // Gruvbox Orange (H=27°)
      orange: [
        "#FCF6F0",
        "#F8E8D5",
        "#F2D4B0",
        "#EBBD86",
        "#E3A359",
        "#D98730",
        "#CD6C11",
        "#B05C0F",
        "#914C0C",
        "#723C0A",
      ],
      // Gruvbox Yellow (H=42°)
      yellow: [
        "#FDFAF0",
        "#FAF2D5",
        "#F6E6AD",
        "#F1D882",
        "#EBC855",
        "#E4B62A",
        "#DAA309",
        "#BB8C08",
        "#997306",
        "#785B05",
      ],
      // Gruvbox Green (H=61°)
      green: [
        "#F9FAF1",
        "#F0F3DC",
        "#E4E9C0",
        "#D5DDA1",
        "#C5D07F",
        "#B3C15C",
        "#A0B13E",
        "#889834",
        "#707D2B",
        "#586322",
      ],
      // Gruvbox Aqua/Teal (H=150°)
      teal: [
        "#F2F9F6",
        "#E0F1E9",
        "#C6E6D7",
        "#A8D9C2",
        "#88CBAB",
        "#68BB93",
        "#4CA97B",
        "#419169",
        "#367856",
        "#2B5F44",
      ],
      // Gruvbox Cyan/Blue (H=175°)
      cyan: [
        "#F0FAF9",
        "#DCF4F1",
        "#BFEAE5",
        "#9EDFD7",
        "#7AD1C7",
        "#56C2B5",
        "#38B1A2",
        "#2F988B",
        "#277D72",
        "#1F635A",
      ],
      // Gruvbox Blue
      blue: [
        "#F2F7F7",
        "#E0EDEC",
        "#C5DDD9",
        "#A7CBC4",
        "#87B7AE",
        "#67A297",
        "#4C8C80",
        "#40786D",
        "#35635A",
        "#2A4E47",
      ],
      // Gruvbox Violet/Purple (H=324°)
      violet: [
        "#F9F3F7",
        "#F1E2EC",
        "#E5CADD",
        "#D7AFCC",
        "#C792B9",
        "#B574A5",
        "#A25991",
        "#8B4C7C",
        "#723F66",
        "#5A3250",
      ],
      // Gruvbox Pink
      pink: [
        "#FAF3F5",
        "#F3E2E8",
        "#E8CADB",
        "#DCAFCB",
        "#CE92B9",
        "#BF74A6",
        "#AE5991",
        "#964C7C",
        "#7C3F66",
        "#623250",
      ],
      // Gruvbox Grape
      grape: [
        "#F7F2F5",
        "#EDE1EA",
        "#DFC8DC",
        "#CFACCC",
        "#BD8EBA",
        "#AA6FA6",
        "#955391",
        "#7F467B",
        "#683A65",
        "#522E4F",
      ],
      // Gruvbox Indigo
      indigo: [
        "#F4F3F6",
        "#E6E3EC",
        "#D0CADD",
        "#B8AFCC",
        "#9E92B9",
        "#8475A5",
        "#6C5A90",
        "#5C4C7B",
        "#4C3F65",
        "#3C324F",
      ],
      // Gruvbox Lime (H=61°)
      lime: [
        "#F9FAF0",
        "#F1F4D8",
        "#E6EBAF",
        "#D9E083",
        "#CAD355",
        "#BAC42A",
        "#A8B30D",
        "#90990B",
        "#767E09",
        "#5D6307",
      ],
    },
    fontFamily: "inter",
    headings: {
      fontFamily: "inter",
      fontWeight: "500",
    },
    defaultGradient: {
      from: "orange",
      to: "yellow",
      deg: 45,
    },
  },
};

/**
 * Synthwave '84
 * Neon retro futuristic theme - https://github.com/robb0wen/synthwave-vscode
 * Hot Pink #FF7EDB, Cyan #72F1B8, Yellow #FEDE5D
 */
const synthwaveTemplate: ThemeTemplate = {
  id: "synthwave-84",
  name: "Synthwave '84",
  description: "A Synthwave-inspired colour theme to satisfy your neon dreams",
  category: "vibrant",
  icon: "IconCandy",
  preview: {
    primaryColor: "#FF7EDB",
    backgroundColor: "#262335",
    textColor: "#FFFFFF",
  },
  theme: {
    primaryColor: "pink",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "xl",
    cursorType: "pointer",
    colors: {
      // Synthwave Hot Pink (H=328°)
      pink: [
        "#FEF0F6",
        "#FDDAEA",
        "#FBBAD9",
        "#F896C4",
        "#F46FAD",
        "#EE4794",
        "#E6247A",
        "#C51F69",
        "#A21A56",
        "#7F1544",
      ],
      // Synthwave Cyan (H=177°)
      cyan: [
        "#EFFBFB",
        "#D9F5F4",
        "#B5EDED",
        "#8CE3E1",
        "#60D7D4",
        "#36C9C5",
        "#15B9B4",
        "#129E9A",
        "#0F827E",
        "#0C6663",
      ],
      // Synthwave Teal
      teal: [
        "#F0FBF9",
        "#DAF5F0",
        "#B6ECE3",
        "#8EE1D3",
        "#64D4C2",
        "#3AC5AF",
        "#1AB49B",
        "#169A85",
        "#127F6D",
        "#0E6456",
      ],
      // Synthwave Yellow (H=51°)
      yellow: [
        "#FEFDF0",
        "#FCF9D5",
        "#F9F2AC",
        "#F5E97F",
        "#F0DE50",
        "#EAD123",
        "#E1C207",
        "#C1A606",
        "#9E8805",
        "#7C6B04",
      ],
      // Synthwave Orange (H=23°)
      orange: [
        "#FEF6F0",
        "#FCE9D6",
        "#FAD4B0",
        "#F6BC86",
        "#F2A15A",
        "#EC842E",
        "#E4680A",
        "#C35909",
        "#A04907",
        "#7D3A06",
      ],
      // Synthwave Red
      red: [
        "#FEF2F2",
        "#FDE0E0",
        "#FBC5C5",
        "#F8A5A5",
        "#F48282",
        "#EE5C5C",
        "#E53B3B",
        "#C52F2F",
        "#A32626",
        "#801E1E",
      ],
      // Synthwave Violet (H=276°)
      violet: [
        "#F8F2FD",
        "#EEE1FB",
        "#DFC7F7",
        "#CEA9F2",
        "#BB88EC",
        "#A665E5",
        "#9146DD",
        "#7C3BBE",
        "#66319C",
        "#51277A",
      ],
      // Synthwave Grape/Purple
      grape: [
        "#F7F2FC",
        "#EDE1F9",
        "#DCC7F3",
        "#C9A9EC",
        "#B488E4",
        "#9E65DA",
        "#8746CF",
        "#733BB1",
        "#5F3192",
        "#4C2773",
      ],
      // Synthwave Blue (H=240°)
      blue: [
        "#F4F3FE",
        "#E5E3FC",
        "#CFCBF9",
        "#B5AFF5",
        "#9890F0",
        "#7A6FEA",
        "#5F52E3",
        "#5045C3",
        "#4239A0",
        "#352E7D",
      ],
      // Synthwave Indigo
      indigo: [
        "#F3F2FD",
        "#E4E1FB",
        "#CBC6F6",
        "#AFA8F0",
        "#9087E8",
        "#7065DF",
        "#5347D4",
        "#463BB5",
        "#3A3194",
        "#2F2873",
      ],
      // Synthwave Green
      green: [
        "#F0FBF4",
        "#DAF6E4",
        "#B5EEC9",
        "#8CE4AB",
        "#60D88C",
        "#36CA6C",
        "#15BA50",
        "#129F44",
        "#0F8238",
        "#0C662C",
      ],
      // Synthwave Lime
      lime: [
        "#F7FCF0",
        "#ECF8DB",
        "#DAF1B6",
        "#C6E88E",
        "#B0DD64",
        "#99D03B",
        "#82C117",
        "#6FA614",
        "#5B8911",
        "#486C0D",
      ],
      // Synthwave Dark
      dark: [
        "#FFFFFF",
        "#E8E4F0",
        "#CCC4DC",
        "#AFA2C6",
        "#907FAE",
        "#715C96",
        "#543B7E",
        "#402A64",
        "#2D1C4A",
        "#241B2E",
      ],
      // Synthwave Gray
      gray: [
        "#F4F2F8",
        "#E6E2F0",
        "#CDC6E0",
        "#B3A8CF",
        "#9789BC",
        "#7B6AA8",
        "#604E92",
        "#4D3D78",
        "#3B2E5E",
        "#2A2044",
      ],
    },
    fontFamily: "nunito",
    headings: {
      fontFamily: "nunito",
      fontWeight: "800",
    },
    spacing: {
      xs: "0.5rem",
      sm: "0.75rem",
      md: "1rem",
      lg: "1.5rem",
      xl: "2rem",
    },
    defaultGradient: {
      from: "pink",
      to: "cyan",
      deg: 135,
    },
  },
};

/**
 * Monokai
 * Classic warm code theme - https://monokai.pro
 * Yellow #E6DB74, Orange #FD971F, Red #F92672, Green #A6E22E
 */
const monokaiTemplate: ThemeTemplate = {
  id: "monokai",
  name: "Monokai",
  description: "The classic Monokai color scheme for code editors",
  category: "classic",
  icon: "IconPlant",
  preview: {
    primaryColor: "#FD971F",
    backgroundColor: "#272822",
    textColor: "#F8F8F2",
  },
  theme: {
    primaryColor: "orange",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "md",
    cursorType: "pointer",
    colors: {
      // Monokai Orange (H=32°)
      orange: [
        "#FEF7F0",
        "#FCEBD6",
        "#F9D9B0",
        "#F5C486",
        "#F0AC5A",
        "#EA922E",
        "#E2780B",
        "#C2670A",
        "#9F5508",
        "#7C4306",
      ],
      // Monokai Yellow (H=54°)
      yellow: [
        "#FEFDF0",
        "#FCFAD5",
        "#F9F4AB",
        "#F5ED7D",
        "#F0E44E",
        "#E9DA21",
        "#E0CD06",
        "#C0B005",
        "#9D9104",
        "#7B7204",
      ],
      // Monokai Red/Pink (H=338°)
      red: [
        "#FEF1F5",
        "#FBDCE8",
        "#F7BFD6",
        "#F29EC1",
        "#EC7BA9",
        "#E45690",
        "#DA3676",
        "#BB2E65",
        "#992653",
        "#771E42",
      ],
      // Monokai Pink
      pink: [
        "#FEF2F6",
        "#FCDFE9",
        "#F8C4D8",
        "#F4A5C4",
        "#EE83AE",
        "#E75F97",
        "#DE3F7F",
        "#BE356C",
        "#9C2C59",
        "#7A2346",
      ],
      // Monokai Green (H=80°)
      green: [
        "#F7FBF0",
        "#ECF6D9",
        "#DCEFB8",
        "#CAE694",
        "#B6DB6D",
        "#A1CF46",
        "#8CC026",
        "#78A520",
        "#63881A",
        "#4F6B15",
      ],
      // Monokai Blue/Cyan (H=190°)
      blue: [
        "#EFFAFC",
        "#D8F3F8",
        "#B4E9F2",
        "#8CDCEA",
        "#62CEE1",
        "#38BED6",
        "#16ACC8",
        "#1393AB",
        "#10798C",
        "#0D5F6E",
      ],
      // Monokai Cyan
      cyan: [
        "#EFFAFC",
        "#D8F3F8",
        "#B4E9F2",
        "#8CDCEA",
        "#62CEE1",
        "#38BED6",
        "#16ACC8",
        "#1393AB",
        "#10798C",
        "#0D5F6E",
      ],
      // Monokai Teal
      teal: [
        "#F0F9F8",
        "#DAF2EE",
        "#B6E7DF",
        "#8EDACD",
        "#64CBB9",
        "#3ABBA5",
        "#1AA990",
        "#16917B",
        "#127866",
        "#0E5F51",
      ],
      // Monokai Violet (H=261°)
      violet: [
        "#F6F3FA",
        "#EAE2F3",
        "#D9C9E9",
        "#C6ADDD",
        "#B18FD0",
        "#9B70C2",
        "#8454B2",
        "#714899",
        "#5D3B7E",
        "#4A2F63",
      ],
      // Monokai Grape
      grape: [
        "#F7F3FA",
        "#ECE2F3",
        "#DCC9E9",
        "#CAADDD",
        "#B78FD0",
        "#A270C2",
        "#8C54B2",
        "#784899",
        "#633B7E",
        "#4F2F63",
      ],
      // Monokai Indigo
      indigo: [
        "#F4F3F9",
        "#E6E2F1",
        "#D0C9E5",
        "#B7ADD8",
        "#9C8FC9",
        "#8070B9",
        "#6654A7",
        "#574890",
        "#483B77",
        "#3A2F5E",
      ],
      // Monokai Lime
      lime: [
        "#F8FCF0",
        "#EEF8D8",
        "#DFF2B0",
        "#CEEA84",
        "#BBE056",
        "#A7D42A",
        "#92C60D",
        "#7DAA0B",
        "#678C09",
        "#516E07",
      ],
      // Monokai Dark
      dark: [
        "#F8F8F2",
        "#E8E8E2",
        "#C8C8C2",
        "#A8A8A2",
        "#888882",
        "#75715E",
        "#5C584A",
        "#49483E",
        "#343429",
        "#272822",
      ],
      // Monokai Gray
      gray: [
        "#F8F8F2",
        "#E6E6E0",
        "#CCCCC6",
        "#B2B2AC",
        "#989892",
        "#7D7D78",
        "#63635E",
        "#4E4E4A",
        "#3C3C38",
        "#272822",
      ],
    },
    fontFamily: "merriweather",
    headings: {
      fontFamily: "merriweather",
      fontWeight: "600",
    },
    defaultGradient: {
      from: "yellow",
      to: "orange",
      deg: 45,
    },
  },
};

/**
 * Material Palenight
 * Elegant purple-blue theme - https://github.com/material-theme/vsc-material-theme
 * Purple #C792EA, Cyan #89DDFF, Blue #82AAFF, Background #292D3E
 */
const palenightTemplate: ThemeTemplate = {
  id: "palenight",
  name: "Material Palenight",
  description: "Elegant Material Design theme with a darker color palette",
  category: "modern",
  icon: "IconSnowflake",
  preview: {
    primaryColor: "#82AAFF",
    backgroundColor: "#292D3E",
    textColor: "#A6ACCD",
  },
  theme: {
    primaryColor: "blue",
    primaryShade: { light: 6, dark: 7 },
    defaultRadius: "md",
    cursorType: "pointer",
    colors: {
      // Palenight Blue (H=220°)
      blue: [
        "#F3F6FE",
        "#E1EBFC",
        "#C7D9F9",
        "#A9C4F5",
        "#88ADF0",
        "#6694EA",
        "#487AE2",
        "#3C68C3",
        "#3256A1",
        "#28457F",
      ],
      // Palenight Cyan (H=197°)
      cyan: [
        "#F0F9FC",
        "#DAF0F8",
        "#B8E4F3",
        "#92D5EC",
        "#68C5E4",
        "#3EB3DA",
        "#1B9FCE",
        "#1788B1",
        "#137091",
        "#0F5872",
      ],
      // Palenight Teal
      teal: [
        "#F0F9F7",
        "#DCF2EC",
        "#B8E6DA",
        "#90D8C6",
        "#66C8B0",
        "#3EB798",
        "#22A380",
        "#1D8C6D",
        "#18735A",
        "#135A47",
      ],
      // Palenight Green (H=82°)
      green: [
        "#F6FAF2",
        "#E9F2DE",
        "#D6E8C3",
        "#C0DBA5",
        "#A8CD84",
        "#8FBD63",
        "#77AB46",
        "#66933C",
        "#547931",
        "#436027",
      ],
      // Palenight Yellow (H=37°)
      yellow: [
        "#FEFAF1",
        "#FCF2DA",
        "#F9E5B9",
        "#F5D694",
        "#F0C46C",
        "#EAB143",
        "#E29B20",
        "#C2851B",
        "#9F6D16",
        "#7C5612",
      ],
      // Palenight Orange (H=14°)
      orange: [
        "#FEF5F1",
        "#FCE6DB",
        "#F9CFBB",
        "#F5B497",
        "#F09670",
        "#EA7648",
        "#E25826",
        "#C24B20",
        "#9F3E1A",
        "#7C3115",
      ],
      // Palenight Red (H=339°)
      red: [
        "#FDF2F5",
        "#FAE0E7",
        "#F5C5D3",
        "#EFA6BD",
        "#E884A5",
        "#DF608B",
        "#D44072",
        "#B63661",
        "#962C50",
        "#76233F",
      ],
      // Palenight Pink (H=302°)
      pink: [
        "#FCF2FA",
        "#F8E0F4",
        "#F1C7EA",
        "#E9ABDE",
        "#DF8CD0",
        "#D46CC1",
        "#C74FB0",
        "#AA4397",
        "#8B377C",
        "#6D2C61",
      ],
      // Palenight Violet (H=261°)
      violet: [
        "#F6F3FC",
        "#EBE2F8",
        "#DAC9F2",
        "#C6ABEA",
        "#B08BE1",
        "#9869D8",
        "#804BCD",
        "#6D40B0",
        "#5A3591",
        "#472B72",
      ],
      // Palenight Grape
      grape: [
        "#F7F3FC",
        "#ECE2F8",
        "#DCC9F2",
        "#C9ABEA",
        "#B48BE1",
        "#9D69D8",
        "#864BCD",
        "#7240B0",
        "#5E3591",
        "#4B2B72",
      ],
      // Palenight Indigo
      indigo: [
        "#F3F3FB",
        "#E3E2F5",
        "#CAC8EC",
        "#AEABE1",
        "#908CD4",
        "#726BC6",
        "#574EB5",
        "#4A429B",
        "#3D3780",
        "#312C65",
      ],
      // Palenight Lime
      lime: [
        "#F8FAF0",
        "#EEF4DB",
        "#DFE9B7",
        "#CDDC8F",
        "#BACD65",
        "#A5BC3D",
        "#90A91C",
        "#7B9118",
        "#657814",
        "#505F10",
      ],
      // Palenight Dark
      dark: [
        "#A6ACCD",
        "#959BBD",
        "#848AAD",
        "#73799D",
        "#646A8D",
        "#565B79",
        "#454A64",
        "#373B52",
        "#2C3042",
        "#292D3E",
      ],
      // Palenight Gray
      gray: [
        "#A6ACCD",
        "#969CBB",
        "#868CA9",
        "#767C97",
        "#676D85",
        "#585E73",
        "#4A4F61",
        "#3D414F",
        "#31343F",
        "#292D3E",
      ],
    },
    fontFamily: "open-sans",
    headings: {
      fontFamily: "open-sans",
      fontWeight: "600",
    },
    defaultGradient: {
      from: "violet",
      to: "cyan",
      deg: 135,
    },
  },
};

/**
 * Grow2on Theme
 * Professional pink theme with clean Roboto typography
 */
const grow2onTemplate: ThemeTemplate = {
  id: "grow2on",
  name: "Grow2on",
  description: "Professional pink theme with clean Roboto typography",
  category: "vibrant",
  icon: "IconRocket",
  preview: {
    primaryColor: "#C74B88",
    backgroundColor: "#FFFFFF",
    textColor: "#212529",
  },
  theme: {
    primaryColor: "pink",
    defaultGradient: {
      from: "pink",
      to: "orange",
      deg: 135,
    },
    primaryShade: { light: 8, dark: 8 },
    defaultRadius: "md",
    fontFamily: "roboto",
    fontFamilyMonospace: "roboto-mono",
    headings: {
      fontFamily: "roboto",
      fontWeight: "500",
    },
    colors: {
      dark: [
        "hsl(220, 19%, 79%)",
        "hsl(220, 19%, 72%)",
        "hsl(220, 19%, 51%)",
        "hsl(220, 19%, 41%)",
        "hsl(220, 19%, 26%)",
        "hsl(220, 19%, 23%)",
        "hsl(220, 19%, 18%)",
        "hsl(220, 19%, 14%)",
        "hsl(220, 19%, 12%)",
        "hsl(220, 19%, 8%)",
      ],
      gray: [
        "hsl(220, 30%, 98%)",
        "hsl(220, 30%, 95%)",
        "hsl(220, 30%, 93%)",
        "hsl(220, 30%, 89%)",
        "hsl(220, 30%, 83%)",
        "hsl(220, 30%, 71%)",
        "hsl(220, 30%, 56%)",
        "hsl(220, 30%, 31%)",
        "hsl(220, 30%, 23%)",
        "hsl(220, 30%, 15%)",
      ],
      orange: [
        "#fff4e6",
        "#ffe8cc",
        "#ffd8a8",
        "#ffc078",
        "#ffa94d",
        "#ff922b",
        "#f56406",
        "#f76707",
        "#e8590c",
        "#d9480f",
      ],
      blue: [
        "hsl(222, 100%, 98%)",
        "hsl(222, 100%, 95%)",
        "hsl(222, 100%, 89%)",
        "hsl(222, 100%, 83%)",
        "hsl(222, 100%, 76%)",
        "hsl(222, 100%, 71%)",
        "hsl(222, 94%, 65%)",
        "hsl(222, 86%, 59%)",
        "hsl(222, 74%, 54%)",
        "hsl(222, 65%, 48%)",
      ],
      violet: [
        "hsl(269, 100%, 95%)",
        "hsl(269, 100%, 90%)",
        "hsl(269, 100%, 83%)",
        "hsl(269, 100%, 74%)",
        "hsl(269, 100%, 65%)",
        "hsl(269, 100%, 58%)",
        "hsl(269, 98%, 54%)",
        "hsl(269, 94%, 50%)",
        "hsl(269, 90%, 48%)",
        "hsl(269, 87%, 45%)",
      ],
      pink: [
        "#fff0f6",
        "#ffdeeb",
        "#fcc2d7",
        "#faa2c1",
        "#f783ac",
        "#f06595",
        "#e7007e",
        "#d6336c",
        "#c2255c",
        "#a61e4d",
      ],
      red: [
        "hsl(359, 100%, 98%)",
        "hsl(359, 100%, 95%)",
        "hsl(359, 100%, 89%)",
        "hsl(359, 100%, 83%)",
        "hsl(359, 100%, 76%)",
        "hsl(359, 100%, 71%)",
        "hsl(359, 94%, 65%)",
        "hsl(359, 86%, 59%)",
        "hsl(359, 74%, 54%)",
        "hsl(359, 65%, 48%)",
      ],
    },
  },
};

/**
 * Custom Theme - Start from scratch
 */
const customThemeTemplate: ThemeTemplate = {
  id: "custom",
  name: "Custom Theme",
  description: "Start with Mantine defaults and import your own JSON configuration",
  category: "custom",
  icon: "IconCode",
  preview: {
    primaryColor: "#868e96",
    backgroundColor: "#f8f9fa",
    textColor: "#495057",
  },
  theme: null, // Will use JSON editor
};

/**
 * All available theme templates
 * Order: Mantine Default first, then themed templates, Custom last
 */
export const themeTemplates: ThemeTemplate[] = [
  mantineDefaultTemplate,
  nordTemplate,
  draculaTemplate,
  catppuccinTemplate,
  oneDarkProTemplate,
  gruvboxTemplate,
  palenightTemplate,
  solarizedTemplate,
  tokyoNightTemplate,
  synthwaveTemplate,
  monokaiTemplate,
  grow2onTemplate,
  customThemeTemplate,
];

/**
 * Get a template by ID
 */
export function getThemeTemplateById(id: string): ThemeTemplate | undefined {
  return themeTemplates.find((t) => t.id === id);
}

/**
 * Get templates by category
 */
export function getThemeTemplatesByCategory(category: ThemeTemplate["category"]): ThemeTemplate[] {
  return themeTemplates.filter((t) => t.category === category);
}
