// Where to send someone after they sign in. The value comes from the address
// bar, so anyone can put anything in a link to our login page. Only pages on
// this site are followed; anything else goes to the home page.
export function safeRedirectPath(value: string | null, origin: string): string {
  if (!value) {
    return "/";
  }

  try {
    const site = new URL(origin);
    const url = new URL(value, site);

    if (url.origin !== site.origin || url.protocol !== site.protocol) {
      return "/";
    }

    // A path starting "//" would be read as another website's address.
    const path = url.pathname.replace(/^\/+/, "/");
    return `${path}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
