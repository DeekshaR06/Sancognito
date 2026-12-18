// OWNER: Part B. One place for "now" so tests can control time. Dates are Asia/Kolkata.
let source: () => Date = () => new Date();
export const getNow = () => source();
export const setNow = (f?: () => Date) => { source = f ?? (() => new Date()); };
export const todayIST = () => new Date(getNow().getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
