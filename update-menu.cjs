
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const app = path.join(__dirname, "src", "app");

const homePath = path.join(app, "HomeClient.tsx");
const routeFolder = path.join(app, "menu");
const routePath = path.join(routeFolder, "page.tsx");
const cssPath = path.join(app, "menu-layout.css");

const source = fs.readFileSync(homePath, "utf8");

if (source.includes("const phBrowseMode =")) {
  console.log("Menu update already installed.");
  process.exit(0);
}

if (fs.existsSync(routePath) || fs.existsSync(cssPath)) {
  throw new Error(
    "Menu route or CSS already exists. No files changed."
  );
}

const ast = ts.createSourceFile(
  "HomeClient.tsx",
  source,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX
);

const edits = [];

function edit(start, end, text) {
  edits.push({ start, end, text });
}

function walk(node, callback) {
  callback(node);
  ts.forEachChild(node, (child) => walk(child, callback));
}

function findAll(node, predicate) {
  const found = [];

  walk(node, (child) => {
    if (predicate(child)) {
      found.push(child);
    }
  });

  return found;
}

function tag(node) {
  return ts.isJsxElement(node)
    ? node.openingElement.tagName.getText(ast)
    : "";
}

function isSection(node) {
  return ["section", "motion.section"].includes(tag(node));
}

function getId(node) {
  if (!ts.isJsxElement(node)) return null;

  const attr = node.openingElement.attributes.properties.find(
    (item) =>
      ts.isJsxAttribute(item) &&
      item.name.getText(ast) === "id"
  );

  return attr?.initializer &&
    ts.isStringLiteral(attr.initializer)
    ? attr.initializer.text
    : null;
}

// =====================================
// FIND HOMEPAGE COMPONENT
// =====================================

const component = ast.statements.find(
  (node) =>
    ts.isFunctionDeclaration(node) &&
    node.body &&
    node.modifiers?.some(
      (mod) => mod.kind === ts.SyntaxKind.DefaultKeyword
    )
);

if (!component) {
  throw new Error("HomeClient component not found.");
}

const main = findAll(
  component,
  (node) => tag(node) === "main"
)[0];

if (!main) {
  throw new Error("Main content not found.");
}

const sections = main.children.filter(isSection);

const menu = sections.find(
  (section) => getId(section) === "menu"
);

const about = sections.find(
  (section) => getId(section) === "about"
);

if (!menu || !about) {
  throw new Error(
    "Menu or About section not found. No files changed."
  );
}

// =====================================
// ADD BROWSE MENU MODE
// =====================================

const firstImport = ast.statements.find(
  ts.isImportDeclaration
);

if (!firstImport) {
  throw new Error("Import section not found.");
}

edit(
  firstImport.getStart(ast),
  firstImport.getStart(ast),
  'import { usePathname as phUsePathname } from "next/navigation";\n' +
  'import "./menu-layout.css";\n\n'
);

edit(
  component.body.getStart(ast) + 1,
  component.body.getStart(ast) + 1,
  '\n  const phBrowseMode = phUsePathname() === "/menu";\n'
);

// =====================================
// FIND DATABASE PRODUCT RENDERING
// =====================================

const productMaps = findAll(menu, (node) => {
  if (!ts.isCallExpression(node)) return false;

  const expression = node.expression;

  return (
    ts.isPropertyAccessExpression(expression) &&
    expression.name.text === "map"
  );
})
  .map((node) => {
    const receiver = node.expression.expression;
    const name = receiver.getText(ast);
    const callback = node.arguments[0]?.getText(ast) || "";

    let score = 0;

    if (
      /^(filtered|filteredItems|filteredMenuItems|visibleItems|items|menuItems|products|featuredItems)(\b|\.)/
        .test(name)
    ) {
      score += 5;
    }

    if (/itemName|openDetails|ProductCard|MenuCard|PizzaCard/.test(callback)) {
      score += 5;
    }

    return { node, receiver, score };
  })
  .filter((item) => item.score > 0)
  .sort((a, b) => b.score - a.score);

if (
  !productMaps.length ||
  (
    productMaps.length > 1 &&
    productMaps[0].score === productMaps[1].score
  )
) {
  throw new Error(
    "Could not uniquely identify pizza product rendering."
  );
}

const productMap = productMaps[0];

let receiver = productMap.receiver;

// Remove previous inline slice when present.

if (
  ts.isCallExpression(receiver) &&
  ts.isPropertyAccessExpression(receiver.expression) &&
  receiver.expression.name.text === "slice"
) {
  receiver = receiver.expression.expression;
}

let receiverText = receiver.getText(ast);

// Check for an existing variable-level slice.

if (ts.isIdentifier(receiver)) {
  const declaration = findAll(
    component,
    (node) =>
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === receiver.text
  )[0];

  const initializer = declaration?.initializer;

  if (
    initializer &&
    ts.isCallExpression(initializer) &&
    ts.isPropertyAccessExpression(initializer.expression) &&
    initializer.expression.name.text === "slice"
  ) {
    edit(
      initializer.getStart(ast),
      initializer.end,
      initializer.expression.expression.getText(ast)
    );
  }
}

// Homepage: 8 items.
// Browse Menu: all items.

edit(
  productMap.receiver.getStart(ast),
  productMap.receiver.end,
  `(${receiverText}).slice(0, phBrowseMode ? undefined : 8)`
);

// Locate the product grid.

let grid = productMap.node.parent;

while (grid && !ts.isJsxElement(grid)) {
  grid = grid.parent;
}

if (!grid || grid === menu) {
  throw new Error("Product grid could not be identified.");
}

edit(
  grid.openingElement.end - 1,
  grid.openingElement.end - 1,
  ' data-ph-menu-grid="true"'
);

// =====================================
// DYNAMIC SECTION HEADING
// =====================================

let headingUpdated = false;

const heading = findAll(
  menu,
  (node) =>
    tag(node) === "h2" &&
    /Featured/i.test(node.getText(ast))
)[0];

if (heading) {
  const original = source.slice(
    heading.openingElement.end,
    heading.closingElement.getStart(ast)
  );

  edit(
    heading.openingElement.end,
    heading.closingElement.getStart(ast),
    `{phBrowseMode ? <>Browse <span>Menu</span></> : <>${original}</>}`
  );

  headingUpdated = true;
}

if (!headingUpdated) {
  const titleAttribute = findAll(
    menu,
    (node) =>
      ts.isJsxAttribute(node) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      /^Featured( Menu)?$/.test(node.initializer.text)
  )[0];

  if (titleAttribute) {
    const oldTitle = titleAttribute.initializer.text;
    const newTitle = oldTitle.replace("Featured", "Browse");

    edit(
      titleAttribute.initializer.getStart(ast),
      titleAttribute.initializer.end,
      `{phBrowseMode ? "${newTitle}" : "${oldTitle}"}`
    );

    headingUpdated = true;
  }
}

// =====================================
// VIEW ALL PIZZAS BUTTON
// =====================================

edit(
  menu.closingElement.getStart(ast),
  menu.closingElement.getStart(ast),
  `
    {!phBrowseMode && (
      <div className="ph-view-all-wrap">
        <a href="/menu" className="ph-view-all-button">
          View All Pizzas
          <span aria-hidden="true">{"\\u2192"}</span>
        </a>
      </div>
    )}
  `
);

// =====================================
// MOVE WHY CHOOSE TO THE BOTTOM
// =====================================

const aboutSource = about.getText(ast);

edit(
  about.getStart(ast),
  about.end,
  ""
);

// Keep other homepage sections unchanged.
// Hide them on the Browse Menu page.

for (const section of sections) {
  if (section === menu || section === about) {
    continue;
  }

  edit(
    section.getStart(ast),
    section.getStart(ast),
    "{!phBrowseMode && ("
  );

  edit(
    section.end,
    section.end,
    ")}"
  );
}

edit(
  main.closingElement.getStart(ast),
  main.closingElement.getStart(ast),
  `
    {!phBrowseMode && (
      ${aboutSource}
    )}
  `
);

// =====================================
// NAVBAR AND FOOTER LINKS
// =====================================

const navigationAreas = findAll(
  ast,
  (node) =>
    ["header", "footer", "motion.header", "motion.footer"]
      .includes(tag(node))
);

const links = {
  "#menu": "/menu",
  "#categories": "/#categories",
  "#about": "/#about",
  "#home": "/#home",
  "#collections": "/#collections",
  "#how-it-works": "/#how-it-works",
};

for (const area of navigationAreas) {
  walk(area, (node) => {
    if (
      ts.isStringLiteral(node) &&
      Object.prototype.hasOwnProperty.call(links, node.text)
    ) {
      edit(
        node.getStart(ast),
        node.end,
        JSON.stringify(links[node.text])
      );
    }
  });
}

// =====================================
// GENERATE UPDATED HOMEPAGE
// =====================================

let updated = source;

edits.sort((a, b) => b.start - a.start);

for (const change of edits) {
  updated =
    updated.slice(0, change.start) +
    change.text +
    updated.slice(change.end);
}

const routeCode = `"use client";

import dynamic from "next/dynamic";

const HomeClient = dynamic(
  () => import("../HomeClient"),
  {
    ssr: false,
    loading: () => (
      <div className="ph-menu-loading">
        Loading PizzaHub menu...
      </div>
    ),
  }
);

export default function BrowseMenuPage() {
  return (
    <div className="ph-browse-page">
      <HomeClient />
    </div>
  );
}
`;

// =====================================
// RESPONSIVE BLACK & RED MENU CSS
// =====================================

const css = `
.ph #menu [data-ph-menu-grid][data-ph-menu-grid] {
  display: grid !important;

  grid-template-columns:
    repeat(4, minmax(0, 1fr)) !important;

  width: 100%;
  max-width: 1440px;

  margin-inline: auto;

  gap: 24px !important;

  align-items: stretch;
}

.ph #menu [data-ph-menu-grid] > * {
  width: 100%;
  max-width: none !important;
  min-width: 0;
}

.ph #menu [data-ph-menu-grid] article {
  width: 100%;
  max-width: none !important;
  height: 100%;
}

.ph-view-all-wrap {
  display: flex;
  justify-content: center;

  width: 100%;

  margin-top: 40px;
  padding-inline: 20px;
}

.ph-view-all-button {
  display: inline-flex;

  align-items: center;
  justify-content: center;

  gap: 14px;

  min-height: 50px;

  padding: 14px 30px;

  background: #C9151B;
  color: #FFFFFF !important;

  border: 1px solid #E51B23;
  border-radius: 9px;

  font-size: 15px;
  font-weight: 700;

  text-decoration: none;

  transition:
    background-color 0.25s ease,
    transform 0.25s ease,
    box-shadow 0.25s ease;
}

.ph-view-all-button:hover {
  background: #E51B23;

  transform: translateY(-3px);

  box-shadow:
    0 8px 24px rgba(229, 27, 35, 0.22);
}

.ph-view-all-button:focus-visible {
  outline: 2px solid #FFFFFF;
  outline-offset: 4px;
}

.ph-browse-page {
  min-height: 100vh;

  background: #080808;
  color: #FFFFFF;
}

.ph-browse-page #menu {
  min-height: 75vh;

  padding-top: 55px;
  padding-bottom: 70px;
}

/* Hide non-menu sections if any remain outside
   the primary homepage sections. */

.ph-browse-page main > section:not(#menu) {
  display: none !important;
}

.ph-menu-loading {
  display: grid;
  place-items: center;

  min-height: 65vh;

  background: #080808;
  color: #FFFFFF;
}

@media (max-width: 1100px) {
  .ph #menu [data-ph-menu-grid][data-ph-menu-grid] {
    grid-template-columns:
      repeat(3, minmax(0, 1fr)) !important;

    gap: 20px !important;
  }
}

@media (max-width: 760px) {
  .ph #menu [data-ph-menu-grid][data-ph-menu-grid] {
    grid-template-columns:
      repeat(2, minmax(0, 1fr)) !important;

    gap: 14px !important;
  }
}

@media (max-width: 420px) {
  .ph #menu [data-ph-menu-grid][data-ph-menu-grid] {
    grid-template-columns:
      minmax(0, 1fr) !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ph-view-all-button {
    transition: none !important;
    transform: none !important;
  }
}
`;

// =====================================
// VALIDATE SYNTAX BEFORE SAVING
// =====================================

function validate(name, code) {
  const parsed = ts.createSourceFile(
    name,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

  if (parsed.parseDiagnostics.length) {
    const errors = parsed.parseDiagnostics
      .map((error) =>
        ts.flattenDiagnosticMessageText(
          error.messageText,
          "\n"
        )
      )
      .join("\n");

    throw new Error(
      `${name} contains syntax errors:\n${errors}`
    );
  }
}

validate("HomeClient.tsx", updated);
validate("page.tsx", routeCode);

// =====================================
// BACKUP AND SAVE
// =====================================

const backupPath =
  homePath + "." + Date.now() + ".bak";

fs.copyFileSync(homePath, backupPath);

fs.mkdirSync(routeFolder, { recursive: true });

fs.writeFileSync(cssPath, css, "utf8");
fs.writeFileSync(routePath, routeCode, "utf8");
fs.writeFileSync(homePath, updated, "utf8");

console.log("");
console.log("PIZZAHUB MENU UPDATE SUCCESSFUL");
console.log("===============================");
console.log("Featured Menu: maximum 8 pizzas");
console.log("Browse Menu: all database pizzas");
console.log("Desktop grid: 4 columns");
console.log("Tablet grid: 3 columns");
console.log("Mobile responsive grid: enabled");
console.log("View All Pizzas button: added");
console.log("Why Choose PizzaHub: moved to bottom");
console.log("Existing pizza images: unchanged");
console.log("Backup:", backupPath);

if (!headingUpdated) {
  console.log(
    "Note: Browse Menu heading needs manual verification."
  );
}
