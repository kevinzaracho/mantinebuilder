import { modals } from "@mantine/modals";
import { LicensesContent } from "./components/LicensesContent";
import { LogoText } from "./components/LogoText";

export function openLicensesModal() {
  modals.open({
    title: <LogoText />,
    size: "lg",
    children: <LicensesContent />,
  });
}
