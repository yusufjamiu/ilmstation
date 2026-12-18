/** The quiz question on screen right now, so a feedback message can say exactly which question it is about. */
let last: { s: string; at: number } | null = null;
export const noteQuestion = (s: string) => { last = { s, at: Date.now() }; };
/** The question seen in the last 10 minutes, if any. */
export const lastQuestion = () => (last && Date.now() - last.at < 600_000 ? last.s : "");
