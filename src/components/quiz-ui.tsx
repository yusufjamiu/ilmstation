import type { ReactNode } from "react";
import { ArrowRight, BookMarked, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shared quiz look: question card, answer pills, feedback, progress and next button. */
const AR = /[؀-ۿ]/;
const isArabic = (t: string) => { const letters = t.replace(/[\s\d\p{P}_]/gu, ""); if (!letters) return false; return (letters.match(/[؀-ۿ]/g)?.length ?? 0) / letters.length > 0.6; };

/** Arabic with a gap: "_____" becomes a shimmering gold gap. */
function ArabicText({ text }: { text: string }) {
  const parts = text.split(/_{3,}/);
  return <>{parts.map((p, i) => <span key={i}>{p}{i < parts.length - 1 && <span className="iq-gap" aria-label="missing words" />}</span>)}</>;
}

export function QuizProgress({ value }: { value: number }) {
  return <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10"><div className="h-full rounded-full bg-gradient-to-r from-primary via-[#e8c24a] to-secondary transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

export function QuizQuestion({ topic, arabic, text, children }: { topic?: string; arabic?: string; text: ReactNode; children?: ReactNode }) {
  // "Prompt\nArabic verse": the prompt on top, the verse in its own frame
  let prompt: ReactNode = text, verse = arabic;
  if (typeof text === "string") {
    const nl = text.indexOf("\n");
    if (nl > 0 && AR.test(text.slice(nl))) { prompt = text.slice(0, nl).trim(); verse = [arabic, text.slice(nl + 1).trim()].filter(Boolean).join(" "); }
    else if (isArabic(text)) { prompt = null; verse = [arabic, text].filter(Boolean).join(" "); }
  }
  return <div className="iq-rise overflow-hidden rounded-3xl border-[1.5px] border-foreground bg-muted shadow-[0_5px_0_var(--foreground)]">
    <div className="p-4 sm:p-5">
      {topic && <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2a9cb8]/60 bg-[#e3f5fa] px-3 py-0.5 text-sm font-semibold text-[#1d84a0]"><BookMarked className="size-3.5" />{topic}</span>}
      {prompt && <h2 className="mt-2.5 font-serif text-[24px] font-bold leading-snug sm:text-[28px]">{prompt}</h2>}
      {verse && <div dir="rtl" lang="ar" className="iq-mushaf mt-3 px-5 pb-4 pt-6 text-center font-arabic text-[28px] leading-[2.15] sm:text-[34px]"><ArabicText text={verse} /></div>}
      {children}
    </div>
  </div>;
}

export type OptionState = "idle" | "picked" | "correct" | "wrong";
export function QuizOption({ letter, text, state = "idle", disabled, onClick }: { letter: string; text: ReactNode; state?: OptionState; disabled?: boolean; onClick?: () => void }) {
  const arabic = typeof text === "string" && isArabic(text);
  const tone = state === "correct" ? "bg-[#2f7352] text-white iq-pop" : state === "wrong" ? "bg-[#c94653] text-white iq-shake" : state === "picked" ? "bg-primary" : "bg-background";
  return <button data-plain type="button" disabled={disabled} onClick={onClick}
    className={cn("group flex w-full items-center gap-3 rounded-2xl border-[1.5px] border-foreground px-2.5 py-2 text-left font-semibold shadow-[0_3px_0_var(--foreground)] transition duration-150 disabled:cursor-default", tone,
      !disabled && "hover:-translate-y-0.5 hover:shadow-[0_5px_0_var(--foreground)] active:translate-y-0.5 active:shadow-[0_1px_0_var(--foreground)]")}>
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] font-bold transition", state === "correct" || state === "wrong" ? "border-white/80 bg-white/15" : "border-current", state === "idle" && !disabled && "group-hover:bg-primary group-hover:text-foreground")}>
      {state === "correct" ? <Check className="size-5" strokeWidth={3} /> : state === "wrong" ? <X className="size-5" strokeWidth={3} /> : letter}
    </span>
    {arabic
      ? <span dir="rtl" lang="ar" className="min-w-0 flex-1 text-right font-arabic text-[24px] font-normal leading-[1.8] sm:text-[26px]">{text}</span>
      : <span className="min-w-0 flex-1">{text}</span>}
  </button>;
}

export function QuizFeedback({ ok, text, source }: { ok: boolean; text?: ReactNode; source?: ReactNode }) {
  return <div aria-live="polite" className={cn("iq-rise rounded-2xl border-[1.5px] p-3.5 text-[#1c1a17]", ok ? "border-[#2f7352] bg-[#c9f2dc]" : "border-[#c94653] bg-[#fdecef]")}>
    <p className={cn("flex items-center gap-1.5 text-sm font-extrabold", ok ? "text-[#2f7352]" : "text-[#c94653]")}>{ok ? <Check className="size-4" strokeWidth={3} /> : <X className="size-4" strokeWidth={3} />}{ok ? "Correct!" : "Incorrect"}</p>
    {text && <p dir="auto" className="mt-1 text-sm leading-relaxed">{text}</p>}
    {source && <p className="mt-2 font-mono text-xs">{source}</p>}
  </div>;
}

export function QuizNext({ label, onClick, disabled }: { label: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button data-plain type="button" disabled={disabled} onClick={onClick}
    className="flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-foreground bg-primary py-3.5 text-base font-extrabold uppercase shadow-[0_4px_0_var(--foreground)] transition hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50">
    {label} <ArrowRight className="size-5" />
  </button>;
}
