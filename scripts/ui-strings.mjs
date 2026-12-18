/* Lists the English UI text written in the app's screens that the dictionary (src/lib/i18n-dict.ts) doesn't translate yet.
   The app auto-translates ONLY these strings (once, cached on the server), so people's names, chats and religious texts are never touched.
   Run after adding screens: node scripts/ui-strings.mjs */
import ts from "typescript";
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
const dsrc = fs.readFileSync(ROOT + "/lib/i18n-dict.ts", "utf8");
const js = ts.transpileModule(dsrc, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const mod = { exports: {} }; new Function("module", "exports", "require", js)(mod, mod.exports, () => ({}));
const DICT = mod.exports.DICT;
const LANGS = ["ar", "fr", "ur", "ha", "id", "tl", "yo", "ig", "bn", "ms"];
const has = (s, l) => !!DICT[s]?.[l] || (/: | · /.test(s) && s.split(/: | · /).filter((b) => /[A-Za-z]/.test(b)).every((b) => has(b.trim(), l)));
const PROPS = new Set(["title", "eyebrow", "label", "placeholder", "aria-label", "description", "desc", "subtitle", "sub", "hint", "text", "cta", "heading", "empty", "note", "tip", "caption", "alt", "body", "help", "blurb", "msg", "message", "line", "lead", "tag", "badge", "button", "action", "name"]);
const norm = (s) => s.replace(/\s+/g, " ").trim().replace(/\d+/g, "{n}");
const CLASSY = /(^|\s)(bg|text|px|py|pb|pt|pl|pr|border|rounded|flex|grid|gap|w|h|min|max|mt|mb|ml|mr|mx|my|p|m|shadow|font|leading|tracking|items|justify|size|inset|top|left|right|bottom|z|opacity|hover|focus|sm|md|lg|xl|dark|col|row|space|ring|outline|transition|duration|animate|overflow|truncate|block|inline|hidden|absolute|relative|fixed|sticky)(-|:|$)/;
const looksText = (s) => {
  if (CLASSY.test(s.trim()) && !/[.!?]$/.test(s.trim()) && /(^|\s)[a-z]+-[\w\[#\/.]+/.test(s)) return null;
  s = norm(s);
  if (s.length < 2 || s.length > 300 || !/[A-Za-z]{2}/.test(s)) return null;
  if (/^(https?:|\/|#|mailto:|data:|\.|@)/.test(s) || /^[\w.-]+@[\w.-]+$/.test(s) || /[{}<>]=|=>|\(\)|;$/.test(s)) return null;
  if (!/ /.test(s) && /^[a-z]/.test(s) && !/^[a-z]+$/.test(s)) return null; // ids like iq_lang, camelCase, kebab-case
  if (/^[a-z0-9:_\-\/\[\]\.!%&>=#()]+( [a-z0-9:_\-\/\[\]\.!%&>=#()]+)+$/.test(s) && /[-:\[]/.test(s)) return null; // class names
  if (/^[a-z]+$/.test(s) && s.length < 3) return null;
  return s;
};
const keys = new Set();
const SKIPCALL = /^(cn|clsx|localStorage\.\w+|sessionStorage\.\w+|\w+\.(startsWith|endsWith|includes|split|replace|get|set|has|delete|getItem|setItem|removeItem|querySelector\w*|closest|addEventListener|removeEventListener|getAttribute|setAttribute|matches|indexOf)|fetch|doc|collection|import|require|new URL|URLSearchParams|console\.\w+|ref|where|orderBy|track|clarity|remember|recall|dispatchEvent|new Event|new CustomEvent)$/;
function walk(dir) { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) { if (["admin", "ui"].includes(f)) continue; walk(p); } else if (p.endsWith(".tsx") && !/admin/.test(f)) scan(p); } }
function scan(file) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const add = (s) => { const t = looksText(s); if (t) keys.add(t); };
  const tmpl = (n) => n.head.text + n.templateSpans.map((sp) => "{n}" + sp.literal.text).join("");
  const visit = (n) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isJsxText(n)) add(n.getText());
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
      const p = n.parent;
      const bad = (ts.isCallExpression(p) && SKIPCALL.test(p.expression.getText())) || ts.isElementAccessExpression(p) || ts.isLiteralTypeNode(p) || ts.isCaseClause(p)
        || (ts.isBinaryExpression(p) && /^(===|!==|==|!=|in)$/.test(p.operatorToken.getText()))
        || (ts.isJsxAttribute(p) && !PROPS.has(p.name.getText())) || (ts.isJsxExpression(p) && ts.isJsxAttribute(p.parent) && !PROPS.has(p.parent.name.getText()))
        || (ts.isPropertyAssignment(p) && p.initializer === n && !PROPS.has(p.name.getText().replace(/["']/g, "")) && !/^(en|label)$/.test(p.name.getText()));
      if (!bad) add(ts.isTemplateExpression(n) ? tmpl(n) : n.text);
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
}
walk(path.join(ROOT, "components")); walk(path.join(ROOT, "routes"));
const missing = [...keys].filter((s) => LANGS.some((l) => !has(s, l))).sort();
fs.writeFileSync(path.join(ROOT, "lib", "ui-strings.json"), JSON.stringify(missing));
console.log(`${keys.size} UI strings found, ${missing.length} not fully translated → src/lib/ui-strings.json`);
