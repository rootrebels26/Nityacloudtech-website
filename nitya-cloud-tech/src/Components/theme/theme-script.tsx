export const THEME_STORAGE_KEY = "nct-theme";

/**
 * Runs before first paint, so the correct theme is applied to <html> without a
 * flash. Kept inline (no imports, no async) on purpose.
 */
export function ThemeScript() {
  const script = `(function(){try{var k="${THEME_STORAGE_KEY}";var s=localStorage.getItem(k)||"system";var d=window.matchMedia("(prefers-color-scheme: dark)").matches;var t=s==="system"?(d?"dark":"light"):s;var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;}catch(e){document.documentElement.dataset.theme="light";}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
