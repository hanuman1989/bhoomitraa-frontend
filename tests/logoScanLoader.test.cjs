// The global logo scan loader: the leaf logo with a moving beam, the caller's
// text and the dots; its look and motion in admin-globals.css.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = require("react/jsx-runtime");

const file = "src/components/common/LogoScanLoader.tsx";
const stylesheet = "src/app/[locale]/admin-globals.css";

function load(deps = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    require: (name) =>
      name === "react/jsx-runtime"
        ? jsx
        : Object.hasOwn(deps, name)
          ? deps[name]
          : (() => {
              throw Error(`Unexpected dependency ${name} in ${file}`);
            })(),
  });
  return mod.exports.default;
}

function nodes(tree) {
  return !tree || typeof tree !== "object"
    ? []
    : Array.isArray(tree)
      ? tree.flatMap(nodes)
      : [tree, ...nodes(tree.props?.children)];
}
const textOf = (tree) =>
  tree === null || tree === undefined || typeof tree === "boolean"
    ? ""
    : typeof tree !== "object"
      ? String(tree)
      : Array.isArray(tree)
        ? tree.map(textOf).join("")
        : textOf(tree.props?.children);
const withClass = (tree, name) =>
  nodes(tree).filter((node) =>
    (node.props?.className ?? "").split(/\s+/).includes(name),
  );

// Only next/image: no translations, so it cannot have text of its own.
const Loader = load({ "next/image": { __esModule: true, default: "Image" } });

test("the logo is next/image with the scan base PNG, decorative", () => {
  const tree = Loader({ title: "Reading your report…" });
  const [image] = nodes(tree).filter((node) => node.type === "Image");
  assert.equal(image.props.src, "/images/logo/logo-scan-base.png");
  assert.equal(image.props.alt, "");
  assert.equal(image.props.width, 120);
  assert.equal(image.props.height, 120);
  assert.ok(fs.existsSync("public/images/logo/logo-scan-base.png"));
  // The logo and the beam sit in one decorative box of 120 × 120 px.
  const box = nodes(tree).find((node) =>
    [node.props?.children].flat().includes(image),
  );
  assert.equal(box.props["aria-hidden"], "true");
  assert.match(box.props.className, /\bsize-30\b/);
});

test("the wrapper is a relative 120 px box, centred, with a fixed 120 px logo (no fill)", () => {
  const tree = Loader({ title: "T" });
  const [image] = nodes(tree).filter((node) => node.type === "Image");
  const box = nodes(tree).find((node) =>
    [node.props?.children].flat().includes(image),
  );
  const classes = box.props.className.split(/\s+/);
  // size-30 = 7.5rem = 120 px; relative, so the beam's percentages are of it.
  assert.ok(classes.includes("relative"));
  assert.ok(classes.includes("size-30"));
  assert.ok(classes.includes("mx-auto"));
  assert.equal(image.props.fill, undefined);
  assert.equal(image.props.width, 120);
  assert.equal(image.props.height, 120);
  assert.match(image.props.className, /\bsize-30\b/);
  assert.match(image.props.className, /\bblock\b/);
});

test("the beam is rendered above the image: after it in the same box, stacked on z-1", () => {
  const tree = Loader({ title: "T" });
  const [image] = nodes(tree).filter((node) => node.type === "Image");
  const box = nodes(tree).find((node) =>
    [node.props?.children].flat().includes(image),
  );
  const children = [box.props.children].flat().filter(Boolean);
  const [beam] = withClass(tree, "logo-scan-beam");
  assert.ok(children.indexOf(image) >= 0);
  assert.ok(children.indexOf(beam) > children.indexOf(image));
  assert.match(beam.props.className, /\bz-1\b/);
  // The beam utility positions it absolutely inside the box.
  const css = fs.readFileSync(stylesheet, "utf8");
  const utility = css.slice(
    css.indexOf("@utility logo-scan-beam"),
    css.indexOf("@utility logo-scan-core"),
  );
  assert.match(utility, /position: absolute;/);
});

test("the beam shows by default and only when scan is true", () => {
  const scanning = Loader({ title: "T" });
  const [beam] = withClass(scanning, "logo-scan-beam");
  assert.ok(beam);
  assert.match(beam.props.className, /\banimate-logo-scan\b/);
  const [core] = withClass(beam, "logo-scan-core");
  assert.match(core.props.className, /\banimate-logo-shine\b/);
  assert.equal(
    withClass(Loader({ title: "T", scan: true }), "logo-scan-beam").length,
    1,
  );
  const still = Loader({ title: "T", scan: false });
  assert.equal(withClass(still, "logo-scan-beam").length, 0);
  assert.equal(withClass(still, "logo-scan-core").length, 0);
  assert.equal(nodes(still).filter((node) => node.type === "Image").length, 1);
});

test("the title always shows, the description only when given; every string comes from props", () => {
  const both = Loader({
    title: "Reading your report…",
    description: "आपकी रिपोर्ट पढ़ी जा रही है…",
  });
  const lines = nodes(both).filter((node) => node.type === "p");
  assert.deepEqual(lines.map(textOf), [
    "Reading your report…",
    "आपकी रिपोर्ट पढ़ी जा रही है…",
  ]);
  // As the prototype: title 22 px bold #101828 (gray-900), 22 px below the
  // logo; description 16 px #475467 (gray-600).
  const title = lines[0].props.className.split(/\s+/);
  for (const name of ["text-[22px]", "font-bold", "text-gray-900", "mt-5.5"])
    assert.ok(title.includes(name), name);
  const description = lines[1].props.className.split(/\s+/);
  for (const name of ["text-base", "text-gray-600"])
    assert.ok(description.includes(name), name);
  assert.equal(
    textOf(both),
    "Reading your report…आपकी रिपोर्ट पढ़ी जा रही है…",
  );
  const titleOnly = Loader({ title: "Loading..." });
  assert.equal(nodes(titleOnly).filter((node) => node.type === "p").length, 1);
  assert.equal(textOf(titleOnly), "Loading...");
  assert.doesNotMatch(
    fs.readFileSync(file, "utf8"),
    /next-intl|useTranslations/,
  );
});

test("a full-screen overlay above dialogs, with the status on the card and the pulse dots", () => {
  const tree = Loader({ title: "T" });
  assert.match(tree.props.className, /\bfixed\b/);
  assert.match(tree.props.className, /\binset-0\b/);
  assert.match(tree.props.className, /\bz-999999\b/);
  // Nothing closes it: no handler anywhere.
  assert.ok(
    nodes(tree).every(
      (node) =>
        !Object.keys(node.props ?? {}).some((key) => /^on[A-Z]/.test(key)),
    ),
  );
  const [card] = nodes(tree).filter((node) => node.props?.role === "status");
  assert.equal(card.props["aria-live"], "polite");
  assert.match(card.props.className, /\brounded-3xl\b/);
  assert.match(card.props.className, /\bdark:bg-gray-900\b/);
  assert.match(card.props.className, /\bshadow-logo-scan-card\b/);
  // max-w-100 = 400 px; the overlay's p-4 leaves 100vw − 32px.
  assert.match(card.props.className, /\bmax-w-100\b/);
  assert.match(tree.props.className, /\bp-4\b/);
  for (const name of ["px-7", "pt-9", "pb-8"])
    assert.ok(card.props.className.split(/\s+/).includes(name), name);
  // Five pulse dots (not the bounce), 10 px, 9 px apart, each 150 ms later.
  assert.equal(withClass(tree, "animate-bounce").length, 0);
  const dots = withClass(tree, "animate-logo-dot");
  assert.equal(dots.length, 5);
  assert.deepEqual(
    dots.map((dot) => dot.props.style.animationDelay),
    ["0ms", "150ms", "300ms", "450ms", "600ms"],
  );
  for (const dot of dots) {
    assert.match(dot.props.className, /\blogo-scan-dot\b/);
    assert.match(dot.props.className, /\bsize-2\.5\b/);
  }
  const row = nodes(tree).find((node) =>
    [node.props?.children].flat().includes(dots[0]),
  );
  assert.match(row.props.className, /\bgap-2\.25\b/);
  assert.match(row.props.className, /\bmt-5\.5\b/);
  // No hex colour or physical direction in any class.
  for (const node of nodes(tree)) {
    const name = node.props?.className ?? "";
    assert.doesNotMatch(name, /#[0-9a-f]{3,8}\b/i);
    assert.doesNotMatch(name, /\b(ml|mr|pl|pr|left|right)-/);
  }
});

test("the stylesheet holds the three theme animations, the card shadow, the beam and dot utilities and the reduced-motion rule", () => {
  const css = fs.readFileSync(stylesheet, "utf8");
  const theme = css.slice(css.indexOf("@theme {"), css.indexOf("@layer base"));
  assert.match(
    theme,
    /--animate-logo-scan: logo-scan 2\.2s cubic-bezier\(0\.45, 0, 0\.55, 1\) infinite\s+alternate;/,
  );
  assert.match(
    theme,
    /--animate-logo-shine: logo-shine 1\.4s linear infinite;/,
  );
  assert.match(
    theme,
    /@keyframes logo-scan \{\s+from \{\s+top: 16%;\s+\}\s+to \{\s+top: 70%;/,
  );
  assert.match(
    theme,
    /@keyframes logo-shine \{\s+from \{\s+background-position: 100% 0;\s+\}\s+to \{\s+background-position: -100% 0;/,
  );
  const beam = css.slice(css.indexOf("@utility logo-scan-beam"));
  assert.match(beam, /inset-inline: 11%;/);
  assert.match(beam, /top: 43%;/);
  assert.match(beam, /height: 44px;/);
  assert.match(beam, /#000 14%,\s+#000 86%/);
  assert.match(beam, /rgba\(255, 206, 40, 0\.22\) 45%/);
  const core = css.slice(css.indexOf("@utility logo-scan-core"));
  assert.match(core, /height: 3px;/);
  assert.match(
    core,
    /#ffb800 0%,\s+#ffe066 35%,\s+#fffdf0 50%,\s+#ffe066 65%,\s+#ffb800 100%/,
  );
  assert.match(core, /background-size: 200% 100%;/);
  assert.match(core, /0 0 4px 1px rgba\(255, 236, 150, 0\.95\)/);
  assert.match(core, /0 0 26px 8px rgba\(255, 160, 0, 0\.3\)/);
  // The mask compiles in WebKit/Blink too.
  assert.match(beam, /-webkit-mask-image: linear-gradient\(/);
  // The pulse dots: their keyframe beside the other two, the prototype green.
  assert.match(
    theme,
    /--animate-logo-dot: logo-dot 1\.2s ease-in-out infinite;/,
  );
  assert.match(
    theme,
    /@keyframes logo-dot \{\s+0%,\s+100% \{\s+opacity: 0\.35;\s+transform: scale\(0\.8\);\s+\}\s+50% \{\s+opacity: 1;\s+transform: scale\(1\);/,
  );
  assert.match(
    theme,
    /--shadow-logo-scan-card: 0 20px 50px rgba\(16, 24, 40, 0\.25\);/,
  );
  assert.match(
    css.slice(css.indexOf("@utility logo-scan-dot")),
    /^@utility logo-scan-dot \{\s+background-color: #00804a;/,
  );
  // Reduced motion: all stop; the beam keeps its resting top (43%) and the
  // dots their full opacity.
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\) \{\s+\.logo-scan-beam,\s+\.logo-scan-core,\s+\.logo-scan-dot \{\s+animation: none;/,
  );
  // The root locale layout loads it: admin and farmer pages alike.
  assert.match(
    fs.readFileSync("src/app/[locale]/layout.tsx", "utf8"),
    /import "\.\/admin-globals\.css";/,
  );
});

test("TimelineGeneratingLoader is gone and nothing imports it", () => {
  assert.equal(
    fs.existsSync(
      "src/app/[locale]/(account)/account/(protected)/crop-timeline/_components/TimelineGeneratingLoader.tsx",
    ),
    false,
  );
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    });
  const users = walk("src").filter(
    (name) =>
      /\.(tsx?|jsx?)$/.test(name) &&
      fs.readFileSync(name, "utf8").includes("TimelineGeneratingLoader"),
  );
  assert.deepEqual(users, []);
  // The three screens use the global loader.
  const using = walk("src")
    .filter(
      (name) =>
        /\.tsx$/.test(name) &&
        fs.readFileSync(name, "utf8").includes("<LogoScanLoader"),
    )
    .map((name) => path.basename(name))
    .sort();
  assert.deepEqual(using, [
    "CropTimeline.tsx",
    "CropTimelineDialog.tsx",
    "SoilTestSmartActionDialog.tsx",
  ]);
});
