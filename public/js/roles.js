// Roles and permissions, shared by the browser and the server.
//   cases      – see and handle ordinary reports
//   sealed     – also see sealed reports (about top management or the Board)
//   admin      – users, audit trail, demo reset, confidential reporters' names in ordinary and sealed cases
//   boardcases – protected channel: reports about the Etik ve Uyum Yöneticisi or the compliance team
// cz-update-3 (Tayfun 24.11.2026): the Hukuk Müşaviri handles cases with the Etik ve Uyum Yöneticisi AND receives the
// protected channel. An account that holds 'boardcases' can never be created or changed from the Users page.
export const ROLE_PERMS = {
  cco: ['cases', 'sealed', 'admin'],             // Etik ve Uyum Yöneticisi
  legal: ['cases', 'sealed', 'boardcases'],      // Hukuk Müşaviri
  co: ['cases'],                                  // Uyum Uzmanı (can be added later from the Users page)
};
// Roles the Etik ve Uyum Yöneticisi can give from the Users page.
export const ROLES = ['cco', 'co'];
export const ALL_ROLES = ['cco', 'legal', 'co'];
export const can = (user, perm) => Boolean(user) && (ROLE_PERMS[user.role] || []).includes(perm);
