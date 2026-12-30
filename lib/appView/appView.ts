/**
 * App view: how website pages look when the mobile app opens them.
 *
 * The app opens some dashboard and legal pages in its in-app browser with `?app=1`
 * (thetafel-mobile/src/lib/web.ts). Google Play and the App Store reject apps that lead people to a page
 * selling a subscription, so in app view everything that could lead to one is hidden: menus, breadcrumbs,
 * billing links, the homepage logo link, the marketing header and footer.
 *
 * It lasts for that one tab only (sessionStorage). Not a cookie: on Android the in-app browser shares its
 * cookies with Chrome, so a cookie would hide the menu in the owner's normal browser too.
 *
 * What gets hidden is in app/globals.css ("App view"); mark new chrome with `data-app-hide`.
 */

export const APP_VIEW_PARAM = 'app'
/** Set by proxy.ts for the current request, so server redirects can keep the app view. */
export const APP_VIEW_HEADER = 'x-app-view'

/** `path` with `?app=1` added when `on`. Expects a path without a hash. */
export function withAppView(path: string, on: boolean): string {
  if (!on) return path
  return `${path}${path.includes('?') ? '&' : '?'}${APP_VIEW_PARAM}=1`
}

/**
 * Runs inline at the top of <body>, before anything paints, so the menus never flash. Sets
 * <html data-app-view>. When sessionStorage is blocked, the parameter still works for that page.
 */
export const APP_VIEW_SCRIPT = `(function(){var k='tafel.appView',on=false;
try{on=new URLSearchParams(location.search).get('${APP_VIEW_PARAM}')==='1'}catch(e){}
try{if(on)sessionStorage.setItem(k,'1');else on=sessionStorage.getItem(k)==='1'}catch(e){}
if(on)document.documentElement.setAttribute('data-app-view','1')})()`
