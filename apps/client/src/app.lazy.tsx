import { lazy } from "react";

export const LazyApp = lazy(async () => {
  // await new Promise((resolve) => setTimeout(resolve, 10000));

  return import("./app");
});
