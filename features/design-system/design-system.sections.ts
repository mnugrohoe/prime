// The design system page's table of contents: groups and their sections, in page order.
// Drives both the side navigation and the section anchors (#colors, #buttons…).

export const designGroups = [
  { key: "foundations", sections: ["colors", "surfaces", "typography", "radius", "icons"] },
  { key: "actions", sections: ["buttons", "toggles", "menus"] },
  { key: "forms", sections: ["inputs", "selects", "amount", "choices"] },
  { key: "display", sections: ["badges", "cards", "accountCards", "table", "money", "people", "states"] },
  { key: "navigation", sections: ["tabBar", "topBar", "tabs", "breadcrumb", "collapsible"] },
  { key: "overlays", sections: ["sheets", "alertDialog", "dialog", "popover", "toasts"] },
  { key: "charts", sections: ["kpi", "barChart", "areaChart", "categoryChart", "meter"] },
] as const;

export type DesignGroup = (typeof designGroups)[number]["key"];
export type DesignSection = (typeof designGroups)[number]["sections"][number];
