import { Box, Fieldset, Stack, Text } from "@mantine/core";
import { useMemo } from "react";
import { ExamplesLocaleProvider, useExamplesCopy, type ExamplesLocale } from "../copy";
import { exampleComponents } from "./exampleComponents";

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function ExamplesList({ showcase }: { showcase: boolean }) {
  const t = useExamplesCopy();
  const components = useMemo(
    () => (showcase ? shuffleArray(exampleComponents) : exampleComponents),
    [showcase],
  );

  return (
    <Stack>
      {components.map((component) => (
        <Fieldset
          p={"md"}
          key={"example-" + component.name}
          legend={
            !showcase ? (
              <Text inherit data-heading style={{ scrollMarginTop: "2rem" }}>
                {t(component.labelKey)}
              </Text>
            ) : null
          }
        >
          {component.content}
        </Fieldset>
      ))}
    </Stack>
  );
}

/**
 * The component gallery. `locale` picks the sample copy; without it the locale comes from the
 * document language.
 */
export function Examples({
  showcase = false,
  locale,
}: {
  showcase?: boolean;
  locale?: ExamplesLocale;
}) {
  const list = <ExamplesList showcase={showcase} />;
  return locale ? <ExamplesLocaleProvider locale={locale}>{list}</ExamplesLocaleProvider> : list;
}

/**
 * Examples wrapped with padding - for use in routes where Box can't be lazy loaded directly
 */
export function ExamplesWithPadding({
  showcase = false,
  locale,
}: {
  showcase?: boolean;
  locale?: ExamplesLocale;
}) {
  return (
    <Box p="md">
      <Examples showcase={showcase} locale={locale} />
    </Box>
  );
}
