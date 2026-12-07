import dayjs from "dayjs";
import localizedFormat from "dayjs/plugin/localizedFormat";
import relativeTime from "dayjs/plugin/relativeTime";
import { BrowserRouter } from "react-router";
import { QueryProvider } from "@providers/query/provider";
import { I18nProvider } from "@providers/i18n/provider";
import { RoutesProvider } from "@/router/routes";

// Import i18n configuration (initializes i18next)
import "@lib/i18n";

dayjs.extend(localizedFormat);
dayjs.extend(relativeTime);

export default function App() {
  return (
    <BrowserRouter>
      <I18nProvider>
        <QueryProvider>
          <RoutesProvider />
        </QueryProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}
