import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebars: SidebarsConfig = {
  docs: [
    {
      type: "doc",
      id: "welcome",
      label: "Welcome",
    },
    {
      type: "category",
      label: "Getting started",
      items: [
        "getting-started/installation",
        "getting-started/first-project",
        "getting-started/first-page",
        "getting-started/first-theme",
      ],
    },
    {
      type: "category",
      label: "Concepts",
      items: ["concepts/overview"],
    },
    {
      type: "category",
      label: "Editors",
      items: ["editors/page-editor", "editors/theme-editor", "editors/keyboard-shortcuts"],
    },
    {
      type: "category",
      label: "Claude (AI)",
      items: ["ai/overview", "ai/limits-and-errors"],
    },
    {
      type: "category",
      label: "Collaboration",
      items: ["collaboration/roles", "collaboration/invitations", "collaboration/share-links"],
    },
    {
      type: "category",
      label: "Export",
      items: ["export/code", "export/project"],
    },
    {
      type: "doc",
      id: "plans/limits",
      label: "Plans and limits",
    },
    {
      type: "category",
      label: "Self-hosting",
      items: ["self-hosting/overview", "self-hosting/deploy", "self-hosting/configuration"],
    },
    {
      type: "category",
      label: "Components",
      items: ["components/button", "components/card"],
    },
  ],
};

export default sidebars;
