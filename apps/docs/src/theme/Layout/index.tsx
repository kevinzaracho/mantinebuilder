import React from "react";
import LayoutOriginal from "@theme-original/Layout";
import type { Props } from "@theme/Layout";

export default function Layout(props: Props): React.ReactElement {
  return <LayoutOriginal {...props} />;
}
