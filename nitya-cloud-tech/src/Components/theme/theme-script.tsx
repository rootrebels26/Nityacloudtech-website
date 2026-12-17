export const THEME_STORAGE_KEY = "nct-theme";

/**
 * Runs before first paint, so the correct theme is applied to <html> without a
 * flash. Kept inline (no imports, no async) on purpose.
 */
export function ThemeScript() {
  // The public marketing/auth site is a fixed LIGHT design (white surfaces,
  // dark navy text). Only the product portals (admin / dashboard /
  // change-password) opt into the user's dark/light preference. Forcing the
  // light theme on every other route prevents the dark-mode override layer from
  // inverting marketing backgrounds to navy while the text stays dark navy
  // (the "invisible text" bug).
  const script = `(function(){try{var k="${THEME_STORAGE_KEY}";var p=location.pathname||"/";var themeAware=p.indexOf("/admin")===0||p.indexOf("/instructor")===0||p.indexOf("/dashboard")===0||p.indexOf("/student")===0||p.indexOf("/change-password")===0;var s=localStorage.getItem(k)||"system";var d=window.matchMedia("(prefers-color-scheme: dark)").matches;var t;if(themeAware){t=s==="system"?(d?"dark":"light"):s;}else{t="light";}var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;}catch(e){document.documentElement.dataset.theme="light";document.documentElement.style.colorScheme="light";}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
