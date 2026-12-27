/** Path to a file in /public that also works when the site is not served from the root. */
export const asset = (path) => `${process.env.PUBLIC_URL || ''}/${path}`;
