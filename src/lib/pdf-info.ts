/* Reads a PDF in the browser before upload: suggests a title and author and draws page 1 as a cover.
   Everything it finds is only a suggestion; the admin can edit it. */
import { loadPdfJs } from "@/components/pdf-reader";

const junk = /^(untitled|microsoft word|document|title|unknown|\s*$)/i;
const fromFileName = (name: string) => name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim()
  .replace(/\b\w/g, (c) => c.toUpperCase());

export async function readPdf(file: File): Promise<{ title: string; author: string; cover: Blob | null }> {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let title = "", author = "";
  try {
    const meta = await pdf.getMetadata();
    const t = String(meta?.info?.Title ?? "").trim(), a = String(meta?.info?.Author ?? "").trim();
    if (t && !junk.test(t) && !/\.(docx?|pdf|indd)$/i.test(t)) title = t;
    if (a && !junk.test(a) && !/^(admin|user|owner|hp|dell|pc|anonymous|unknown)$/i.test(a)) author = a;
  } catch { /* no metadata */ }
  const page = await pdf.getPage(1);
  if (!title || !author) {
    // the biggest text on the first page is usually the title; a "by …" line is usually the author
    try {
      const tc = await page.getTextContent();
      const items = (tc.items as { str: string; transform: number[] }[]).filter((i) => i.str?.trim());
      const by = items.map((i) => i.str.trim()).find((t) => /^by\s+\S/i.test(t) && t.length <= 60);
      if (!author && by) author = by.replace(/^by\s+/i, "").trim();
      const size = (i: { transform: number[] }) => Math.abs(i.transform[3] || i.transform[0] || 0);
      const max = Math.max(0, ...items.map(size));
      const big = items.filter((i) => size(i) >= max * 0.9).map((i) => i.str.trim()).join(" ").replace(/\s+/g, " ").trim();
      if (!title && big.length >= 3 && big.length <= 120) title = big;
    } catch { /* scanned page, no text */ }
  }
  if (!title) title = fromFileName(file.name);
  let cover: Blob | null = null;
  try {
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 700 / base.width });
    const c = document.createElement("canvas");
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    cover = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.85));
  } catch { /* couldn't draw */ }
  void pdf.destroy?.();
  return { title, author, cover };
}
