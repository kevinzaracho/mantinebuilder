import {
  Box,
  Center,
  Group,
  MantineProvider,
  Progress,
  Stack,
  useComputedColorScheme,
  useMantineTheme,
} from "@mantine/core";
import "@mantine/core/styles.css";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { brandFont } from "@hooks/fonts/local-fonts";
import { MantineBuilderIcon } from "@mantinebuilder/brand";
import { DecryptedText } from "./DecryptedText";

export function Fallback() {
  return (
    <MantineProvider defaultColorScheme="auto">
      <Content />
    </MantineProvider>
  );
}

function Content() {
  const [showProgressBarRaw, setShowProgressBarRaw] = useState(false);
  const [showProgressBar, setShowProgressBar] = useState(false);

  // Load brand font directly for fallback (no React Query available here)
  useEffect(() => {
    const fontId = brandFont.id;
    const styleId = `fontsource-fallback-${fontId}`;

    // Skip if already injected
    if (
      document.querySelector(`style[data-fontsource="${fontId}"]`) ||
      document.querySelector(`#${styleId}`)
    ) {
      return;
    }

    fetch(`https://api.fontsource.org/v1/fonts/${fontId}`)
      .then((res) => res.json())
      .then((font) => {
        const style = document.createElement("style");
        style.id = styleId;
        style.setAttribute("data-fontsource", fontId);

        let css = "";
        for (const [weightKey, weight] of Object.entries(font.variants)) {
          for (const [styleKey, variant] of Object.entries(
            weight as Record<string, Record<string, { url?: { woff2?: string } }>>,
          )) {
            const url = variant?.latin?.url?.woff2;
            if (!url) continue;

            css += `
              @font-face {
                font-family: '${font.family}';
                src: url('${url}') format('woff2');
                font-weight: ${weightKey};
                font-style: ${styleKey};
                font-display: swap;
              }
            `;
          }
        }

        if (css) {
          style.textContent = css;
          document.head.appendChild(style);
        }
      })
      .catch(() => {
        // Silently fail - app will still work with fallback font
      });
  }, []);

  useEffect(() => {
    const timer = showProgressBarRaw
      ? setTimeout(() => {
          setShowProgressBar(true);
        }, 3000)
      : false;

    return () => {
      if (timer !== false) {
        clearTimeout(timer);
      }
    };
  }, [showProgressBarRaw, setShowProgressBar, setShowProgressBarRaw]);

  const theme = useMantineTheme();

  const scheme = useComputedColorScheme();

  const shade =
    typeof theme.primaryShade === "object" ? theme.primaryShade[scheme] : theme.primaryShade;

  const fillColor = theme.colors[theme.primaryColor][shade];

  return (
    <Center h={"100dvh"}>
      <Stack gap={0}>
        <AnimatePresence presenceAffectsLayout>
          <Group>
            <Box component={motion.div} layout w={"2.5rem"} h={"2.5rem"}>
              <MantineBuilderIcon color={fillColor} size="100%" />
            </Box>

            <DecryptedText
              layout
              key={"mantinebuilder"}
              style={{
                fontFamily: brandFont.fontFamily,
                fontSize: "2rem",
                fontWeight: 600,
                whiteSpace: "nowrap",
                width: "270px",
              }}
              useOriginalCharsOnly
              maxIterations={20}
              speed={30}
              sequential
              text="Mantine Builder"
              animateOn="view"
              revealDirection="start"
              onEndReveal={() => {
                setShowProgressBarRaw(true);
              }}
            />
          </Group>

          {showProgressBar ? (
            <Box
              key={"progress"}
              component={motion.div}
              transition={{ duration: 5 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              layout
            >
              <Box mt={"1rem"}>
                <Progress value={100} animated />
              </Box>
            </Box>
          ) : null}
        </AnimatePresence>
      </Stack>
    </Center>
  );
}
