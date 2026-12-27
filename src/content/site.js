/** While you are still adding content, empty fields show as quiet "Not added yet" slots.
 *  Set this to false before going live and every empty field disappears instead. */
export const SHOW_EMPTY = false;

/**
 * Where the contact form sends its messages. Until `endpoint` is set, the form says plainly that it is not connected.
 * It works with any service that accepts JSON and answers with a success status, for example:
 *   Formspree   endpoint: 'https://formspree.io/f/your-form-id'
 *   Web3Forms   endpoint: 'https://api.web3forms.com/submit', extra: { access_key: 'your-key' }
 *   your own    endpoint: '/api/contact'
 */
export const CONTACT_FORM = { endpoint: null, extra: {} };
