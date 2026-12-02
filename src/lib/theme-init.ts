export const THEME_STORAGE_KEY = 'lc-theme';

/**
 * Runs in <head> before first paint so a saved light/dark choice never flashes.
 * "auto" leaves data-theme unset and the CSS follows prefers-color-scheme.
 */
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;
