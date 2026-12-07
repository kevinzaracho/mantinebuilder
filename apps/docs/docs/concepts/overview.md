---
sidebar_position: 1
sidebar_label: "Concepts"
---

# Concepts

These terms appear throughout the app and the docs.

## Projects

A **project** groups the themes and pages for one site or app. Each project has one owner, optional editors and viewers, and one **active theme**. A project starts empty.

Your projects are listed on the start page. Projects that exist only in this browser are called **local projects** (see below).

## Roles

Every project member has one role: **owner**, **editor** or **viewer**. The owner can do everything. Editors can edit pages and use AI. Viewers can see the project. The full table is in [Roles and permissions](/collaboration/roles).

## Themes

A **theme** is a Mantine theme object. It holds the settings that Mantine reads: colors, fonts, spacing, radius, shadows, breakpoints and so on. The theme editor edits this object through a visual interface, or as JSON.

A project can have several themes. One of them is the **active theme**. The canvas, the previews and the exported code use the active theme.

## Pages

A **page** is a tree of components. Each node in the tree is one Mantine component with its props and its children. The page editor shows the tree in the left panel and the result on the canvas.

Each page has a background color in the canvas settings. Components can be hidden without being deleted.

## Home page

A project can have one **home page**. The project page shows the home page as a preview. Set the home page from the menu of a page in the **Pages** section.

## Previews

A **preview** is a snapshot of a saved page, with the active theme at the time you create it. Anyone with the link can open it. See [Share links and previews](/collaboration/share-links).

## Local projects

Guest users create **local projects**. They are stored in the browser. Local projects cannot be shared or use AI. You can upload a local project to the cloud at any time. See [Access and accounts](/getting-started/installation).

## AI runs

An **AI run** is one request from you to Claude, from the first message until Claude finishes. Claude works through the same editor operations as you. One run is one undo step. See [Claude in the editor](/ai/overview).

## Plans

Every account is on a **plan**. The plan sets how many projects you can own, how many collaborators a project can have, and how many AI requests you can make per day. See [Plans and limits](/plans/limits).
