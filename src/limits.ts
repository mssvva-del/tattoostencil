// Who may export. Pure, checked by tests/logic.test.mjs.
export const FREE_EXPORTS = 3;
/** Any payment (plan or +20 HD pack) unlocks export; HD itself is counted on the server. */
export const paid = (s: { pro: boolean; pack?: boolean }) => s.pro || !!s.pack;
export const canExportWith = (s: { exports: number; pro: boolean; pack?: boolean }) => paid(s) || s.exports < FREE_EXPORTS;
