/**
 * The plugin's stylesheet runs inside WP admin, so every rule is scoped to the
 * app's mount point: Tailwind's preflight and utilities (`.fixed`, `.hidden`)
 * would otherwise restyle the admin around it. `:where()` adds no specificity, so
 * the cascade inside the app is unchanged. The radar sheet's own faces point at
 * Predispute's font folder, which the plugin doesn't ship, so they are dropped.
 */
import postcss, { type AtRule, type Rule } from "postcss";

const SCOPE = ":where(#representments-app)";

function scopeSelector(sel: string): string {
  const s = sel.trim();
  if (s.includes("#representments-app")) return s;
  const root = s.match(/^(html|body|:root|:host)\b(.*)$/);
  if (root) return `${SCOPE}${root[2]}`;
  return `${SCOPE} ${s}`;
}

function insideKeyframes(rule: Rule): boolean {
  for (let p: { type: string; parent?: unknown } | undefined = rule.parent; p; p = p.parent as typeof p) {
    if (p.type === "atrule" && /keyframes$/.test((p as unknown as AtRule).name)) return true;
  }
  return false;
}

export async function scopeToApp(css: string): Promise<string> {
  const root = postcss.parse(css);
  root.walkAtRules("font-face", (face) => {
    if (/predispute/i.test(face.toString())) face.remove();
  });
  root.walkRules((rule) => {
    if (insideKeyframes(rule)) return;
    rule.selectors = rule.selectors.map(scopeSelector);
  });
  return root.toString();
}
