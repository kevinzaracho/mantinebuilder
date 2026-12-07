import { lazy } from "react";

export const LazyApp = lazy(async () => {
  return import("./App");
});
