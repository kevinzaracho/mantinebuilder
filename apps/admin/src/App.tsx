import { BrowserRouter } from "react-router";
import { QueryProvider } from "@providers/query/provider";
import { RoutesProvider } from "@/router/routes";

export default function App() {
  return (
    <BrowserRouter>
      <QueryProvider>
        <RoutesProvider />
      </QueryProvider>
    </BrowserRouter>
  );
}
