export const THEME_KEY = "getpack-theme";

/**
 * Runs inline before first paint, so a returning visitor never sees the wrong theme flash.
 * The choice lives on <html data-theme>; both the CSS and useTheme read it from there.
 */
export const themeScript = `(()=>{let t;try{t=localStorage.getItem("${THEME_KEY}")}catch{}
if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
document.documentElement.dataset.theme=t})()`;
