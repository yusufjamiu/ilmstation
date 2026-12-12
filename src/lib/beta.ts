/** Last day of the beta is the day before this (Lagos time). Change it to extend the beta. */
export const BETA_END = "2026-12-31";
export const betaOn = (t = Date.now()) => new Date(t + 3600_000).toISOString().slice(0, 10) < BETA_END;
