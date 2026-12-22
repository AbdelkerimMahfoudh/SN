import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { dayLabel, timeLabel } from './dates';
import { splitSchemas } from './schema';

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s: string) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_(.+?)_/g, '<em>$1</em>');
}

export function markdownToHtml(md: string): string {
  return splitSchemas(md).map((s) => s.kind === 'svg' ? `<div class="schema">${s.svg}</div>` : textToHtml(s.text)).join('\n');
}

function textToHtml(md: string): string {
  const out: string[] = [];
  let inList = false;
  for (const raw of md.split('\n')) {
    const line = raw.trimEnd();
    const isItem = line.startsWith('- ');
    if (inList && !isItem) { out.push('</ul>'); inList = false; }
    if (line.startsWith('## ')) out.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (line.startsWith('> ')) out.push(`<p class="note">${inline(line.slice(2))}</p>`);
    else if (isItem) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(line.slice(2))}</li>`); }
    else if (line) out.push(`<p>${inline(line)}</p>`);
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

/** Validated: "Validé par …"; otherwise a clear draft banner, so an unchecked correction isn't passed on as final. */
function statusHtml(v?: { by: string; at: number }) {
  return v
    ? `<p class="status ok">Corrigé validé par ${esc(v.by)} le ${dayLabel(v.at)} à ${timeLabel(v.at)}</p>`
    : `<p class="status draft">Brouillon – non validé : corrigé proposé par l’IA, à vérifier par un enseignant</p>`;
}

/** The students' sheet: énoncé only, no trace of the corrigé. Not validated: the draft banner stays. */
export async function exportEnoncePdf(title: string, enonce: string, validated?: { by: string; at: number }) {
  const banner = validated ? '' : '<p class="status draft">Brouillon – non validé : exercice proposé par l’IA, à vérifier par un enseignant</p>';
  await sharePdf(title, '<small>Sciences naturelles</small>', banner + markdownToHtml(enonce));
}

export async function exportCorrectionPdf(title: string, text: string, at: number, validated?: { by: string; at: number }) {
  await sharePdf(title, `<small>SN — ${dayLabel(at)} à ${timeLabel(at)}</small>`, statusHtml(validated) + markdownToHtml(text));
}

async function sharePdf(title: string, sub: string, body: string) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#13203A;margin:36px;font-size:13pt;line-height:1.55}
    header{border-bottom:3px solid #2FB898;padding-bottom:8px;margin-bottom:18px}
    header h1{font-size:18pt;margin:0;color:#0B1B3F} header small{color:#5B6780}
    h2{font-size:14pt;color:#0B1B3F;margin-top:18px} .note{background:#FFF4DB;color:#7A5200;padding:8px 10px;border-radius:6px}
    .schema{margin:12px 0;page-break-inside:avoid;text-align:center} .schema svg{max-width:100%;height:auto;max-height:420px}
    .status{font-weight:700;padding:8px 10px;border-radius:6px;margin:0 0 16px} .status.ok{background:#E3F5EC;color:#17734D} .status.draft{background:#FDE7E7;color:#A12B2B}
  </style></head><body><header><h1>${esc(title)}</h1>${sub}</header>${body}</body></html>`;
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Exporter en PDF' });
  }
}
