import { MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import "@mantine/notifications/styles.css";
import { ReactNode } from "react";
import { useBrandFont } from "@/hooks/fonts/use-brand-font";

export function ProviderMantine({ children }: { children?: ReactNode }) {
  // Load brand font (Nunito)
  useBrandFont();

  return (
    <MantineProvider defaultColorScheme="auto">
      <Notifications position="top-right" />
      <ModalsProvider>{children}</ModalsProvider>
    </MantineProvider>
  );
}
