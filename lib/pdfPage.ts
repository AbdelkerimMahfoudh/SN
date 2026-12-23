import { splitSchemas } from './schema';

/** The exported pages, as HTML. Nothing here needs the phone, so the look can be checked on a computer. */
export type HeaderStyle = 'bandeau' | 'copie' | 'illustre';

export interface PdfPage {
  title: string;
  /** "Exercice", "Série d’exercices", "Sujet de Bac", "Corrigé"… */
  kind: string;
  /** SN → 7ᵉ D, M → 7ᵉ C. Unknown for a photographed exercise. */
  serie?: 'SN' | 'M';
  points?: number;
  /** "6 exercices", or the date. */
  detail?: string;
  /** Students write their name on it. */
  forStudents?: boolean;
  body: string;
}

export function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s: string) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_(.+?)_/g, '<em>$1</em>');
}

export function markdownToHtml(md: string): string {
  return splitSchemas(md).map((s) => s.kind === 'svg' ? `<div class="schema">${s.svg}</div>` : textToHtml(s.text)).join('\n');
}

const PART = /^\*\*((?:I|II)- [^*]+)\*\*$/;
const ITEM = /^\*\*((?:Exercice \d+|QCM|QROC)\b[^*]*?)(?: \(([^()]*points?)\))?\*\*$/;

function textToHtml(md: string): string {
  const out: string[] = [];
  let inList = false;
  for (const raw of md.split('\n')) {
    const line = raw.trimEnd();
    const isItem = line.startsWith('- ');
    if (inList && !isItem) { out.push('</ul>'); inList = false; }
    const part = line.match(PART), item = line.match(ITEM);
    if (line.startsWith('## ')) out.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (part) out.push(`<h2 class="part">${esc(part[1])}</h2>`);
    else if (item) out.push(`<h2><span>${esc(item[1])}</span>${item[2] ? `<b>${esc(item[2])}</b>` : ''}</h2>`);
    else if (line.startsWith('> ')) out.push(`<p class="note">${inline(line.slice(2))}</p>`);
    else if (isItem) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(line.slice(2))}</li>`); }
    else if (line) out.push(`<p>${inline(line)}</p>`);
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

const logo = (size: number, check: string) => `<svg width="${size}" height="${size}" viewBox="180 180 680 690"><defs><linearGradient id="lf" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2FAE78"/><stop offset="1" stop-color="#5FD9A4"/></linearGradient></defs><path d="M318 742 L236 824" stroke="#2FAE78" stroke-width="40" stroke-linecap="round"/><path d="M318 742 C 286 470, 468 248, 790 226 C 812 548, 610 760, 318 742 Z" fill="url(#lf)"/><path d="M418 516 L506 604 L676 408" fill="none" stroke="${check}" stroke-width="54" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const badge = (p: PdfPage) => ['SN', p.serie && (p.serie === 'SN' ? '7<sup>e</sup> D' : '7<sup>e</sup> C'), 'Bac'].filter(Boolean).join(' · ');
const facts = (p: PdfPage) => [p.detail, p.points && `${p.points} points`].filter(Boolean).join(' · ');

const nameRow = '<div class="eleve"><span>Nom et prénom</span><i></i><span>Classe</span><i class="s"></i><span>Date</span><i class="s"></i></div>';

/** Double helix, drawn as two strands and their rungs. */
function helix(x0: number, y0: number, turns: number, step: number, amp: number, color: string): string {
  const n = turns * 16, at = (i: number, s: number) => `${(x0 + i * step).toFixed(1)} ${(y0 + s * amp * Math.sin((i / 16) * 2 * Math.PI)).toFixed(1)}`;
  const strand = (s: number) => `<path d="M${Array.from({ length: n + 1 }, (_, i) => at(i, s)).join('L')}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`;
  const rungs = Array.from({ length: n + 1 }, (_, i) => (i % 2 && Math.abs(Math.sin((i / 16) * 2 * Math.PI)) > 0.3 ? `<path d="M${at(i, 1)}L${at(i, -1)}" stroke="${color}" stroke-width="2" opacity=".6"/>` : '')).join('');
  return rungs + strand(1) + strand(-1);
}

const HEADERS: Record<HeaderStyle, { css: string; html: (p: PdfPage) => string }> = {
  // Full banner, the closest to the Graytna sheets.
  bandeau: {
    css: `.head{background:linear-gradient(120deg,#12203F,#1C3A6B 60%,#1F7A5C);color:#fff;border-radius:14px;padding:16px 20px 18px;margin-bottom:16px}
      .head .top{display:flex;justify-content:space-between;align-items:center}
      .head .tile{background:#fff;border-radius:10px;padding:7px 12px;display:flex;align-items:center;gap:8px;color:#12203F;font-weight:800;font-size:11pt}
      .head .pill{background:#fff;color:#17734D;border-radius:20px;padding:4px 14px;font-weight:800;font-size:10pt}
      .head h1{font-size:21pt;line-height:1.2;margin:14px 0 4px;text-align:center} .head p{margin:0;text-align:center;color:#CFEFE0;font-size:11.5pt}`,
    html: (p) => `<div class="head"><div class="top"><div class="tile">${logo(34, '#fff')}Sciences naturelles</div><div class="pill">${badge(p)}</div></div><h1>${esc(p.title)}</h1><p>${esc([p.kind, facts(p)].filter(Boolean).join(' · '))}</p></div>${p.forStudents ? nameRow : ''}`,
  },
  // An exam sheet: name lines and a box for the mark.
  copie: {
    css: `.head{border:2.5px solid #12203F;border-radius:12px;margin-bottom:16px;overflow:hidden}
      .head .top{display:flex;align-items:stretch}
      .head .side{background:#12203F;color:#fff;width:112px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px 4px;font-weight:800;font-size:9.5pt;gap:6px;text-align:center;white-space:nowrap}
      .head .mid{flex:1;padding:14px 18px} .head .kind{color:#17734D;font-weight:800;font-size:10pt;letter-spacing:1.5px;text-transform:uppercase}
      .head h1{font-size:19pt;line-height:1.2;margin:4px 0;color:#12203F} .head .mid p{margin:0;color:#5B6780;font-size:11pt}
      .head .mark{width:88px;border-left:2.5px dashed #9EDDBF;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:10px 4px;color:#5B6780;font-size:9.5pt;font-weight:700} .head .mark b{font-size:19pt;color:#12203F}
      .head .eleve{margin:0;border-radius:0;border-top:2.5px solid #12203F}`,
    html: (p) => `<div class="head"><div class="top"><div class="side">${logo(46, '#12203F')}<span>${badge(p)}</span></div><div class="mid"><div class="kind">${esc(p.kind)}</div><h1>${esc(p.title)}</h1><p>Sciences naturelles${facts(p) ? ` · ${esc(facts(p))}` : ''}</p></div>${p.forStudents && p.points ? `<div class="mark">NOTE<b>/ ${p.points}</b></div>` : ''}</div>${p.forStudents ? nameRow : ''}</div>`,
  },
  // Light and drawn: DNA, a cell, a neuron.
  illustre: {
    css: `.head{position:relative;background:#E3F5EC;border-radius:16px;padding:20px 22px 22px;margin-bottom:16px;overflow:hidden;min-height:112px}
      .head .art{position:absolute;right:0;top:0;height:100%} .head .in{position:relative;width:66%}
      .head .brand{display:flex;align-items:center;gap:8px;color:#17734D;font-weight:800;font-size:11pt}
      .head h1{font-size:22pt;line-height:1.15;margin:10px 0 10px;color:#12203F}
      .head .chips span{display:inline-block;background:#fff;border-radius:16px;padding:3px 11px;margin:0 5px 5px 0;font-size:10pt;font-weight:700;color:#12203F} .head .chips span:first-child{background:#12203F;color:#fff}`,
    html: (p) => `<div class="head"><svg class="art" viewBox="0 0 250 150" preserveAspectRatio="xMaxYMid slice"><circle cx="185" cy="78" r="92" fill="#C9EBDA"/><g transform="rotate(-32 160 80)">${helix(70, 80, 2, 6, 17, '#2FAE78')}</g><g><ellipse cx="212" cy="112" rx="28" ry="22" fill="#fff" stroke="#12203F" stroke-width="2.5"/><circle cx="206" cy="112" r="9" fill="#5FD9A4" stroke="#12203F" stroke-width="2"/><path d="M220 101q8 3 4 8M222 118q7-1 8 4" fill="none" stroke="#12203F" stroke-width="2" stroke-linecap="round"/></g><g fill="none" stroke="#12203F" stroke-width="2.5" stroke-linecap="round"><path d="M136 34q22 10 44 2t46-6M136 34l-13-11M136 34l-15 3M136 34l-8 13M136 34l3-15"/><path d="M226 30l9-7M226 30l11 2M226 30l6 9"/></g><circle cx="136" cy="34" r="6.5" fill="#F5B841" stroke="#12203F" stroke-width="2"/></svg><div class="in"><div class="brand">${logo(28, '#fff')}Sciences naturelles</div><h1>${esc(p.title)}</h1><div class="chips">${[esc(p.kind), badge(p), ...esc(facts(p)).split(' · ')].filter(Boolean).map((t) => `<span>${t}</span>`).join('')}</div></div></div>${p.forStudents ? nameRow : ''}`,
  },
};

export function pdfPage(p: PdfPage, style: HeaderStyle): string {
  const h = HEADERS[style];
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
    *{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
    body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#13203A;margin:36px;font-size:13pt;line-height:1.55}
    sup{font-size:.7em;line-height:0}
    ${h.css}
    .eleve{display:flex;align-items:flex-end;gap:8px;font-size:10.5pt;font-weight:700;color:#5B6780;padding:14px 16px 10px;margin:-4px 0 14px} .eleve i{flex:3;border-bottom:1.5px dotted #5B6780;height:14px} .eleve i.s{flex:1}
    h2{display:flex;justify-content:space-between;align-items:center;font-size:14pt;color:#17734D;background:#EEF8F3;border-left:6px solid #3DBF86;border-radius:0 8px 8px 0;padding:6px 12px;margin:22px 0 10px;page-break-after:avoid} h2 b{font-size:11pt;color:#12203F}
    h2.part{background:#12203F;color:#fff;border-left:0;border-radius:8px} .note{background:#FFF4DB;color:#7A5200;padding:8px 10px;border-radius:6px}
    .schema{margin:12px 0;page-break-inside:avoid;text-align:center} .schema svg{max-width:100%;height:auto;max-height:560px;font-family:Helvetica,Arial,sans-serif}
    .status{font-weight:700;padding:8px 10px;border-radius:6px;margin:0 0 16px} .status.ok{background:#E3F5EC;color:#17734D} .status.draft{background:#FDE7E7;color:#A12B2B}
  </style></head><body>${h.html(p)}${p.body}</body></html>`;
}
