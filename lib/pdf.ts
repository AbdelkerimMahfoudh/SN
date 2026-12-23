import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { dayLabel, timeLabel } from './dates';
import type { ExerciseSpec } from './exercise';
import { esc, markdownToHtml, pdfPage, type HeaderStyle, type PdfPage } from './pdfPage';

/** The header used by every exported PDF. */
const STYLE: HeaderStyle = 'bandeau';

type Stamp = { by: string; at: number };

/** Validated: "Validé par …"; otherwise a clear draft banner, so an unchecked correction isn't passed on as final. */
function statusHtml(v?: Stamp) {
  return v
    ? `<p class="status ok">Corrigé validé par ${esc(v.by)} le ${dayLabel(v.at)} à ${timeLabel(v.at)}</p>`
    : `<p class="status draft">Brouillon – non validé : corrigé proposé par l’IA, à vérifier par un enseignant</p>`;
}

/** What the header says about a created exercise, série or exam. */
function about(spec?: ExerciseSpec): Pick<PdfPage, 'kind' | 'serie' | 'points' | 'detail'> {
  if (!spec) return { kind: '' };
  if (spec.mode === 'examen') return { kind: 'Devoir', serie: spec.serie, points: 20 };
  if (spec.mode === 'serie') return { kind: 'Série d’exercices', serie: spec.serie, detail: `${spec.nombre} exercices`, points: (spec.nombre ?? 0) * spec.points };
  return { kind: 'Exercice', serie: spec.serie, points: spec.points };
}

/** The students' sheet: énoncé only, no trace of the corrigé. Not validated: the draft banner stays. */
export async function exportEnoncePdf(title: string, enonce: string, validated?: Stamp, spec?: ExerciseSpec) {
  const banner = validated ? '' : '<p class="status draft">Brouillon – non validé : exercice proposé par l’IA, à vérifier par un enseignant</p>';
  await sharePdf({ ...about(spec), title, forStudents: true, body: banner + markdownToHtml(enonce) });
}

export async function exportCorrectionPdf(title: string, text: string, at: number, validated?: Stamp, spec?: ExerciseSpec) {
  const a = about(spec);
  await sharePdf({ ...a, title, kind: a.kind ? `Corrigé · ${a.kind}` : 'Corrigé', detail: a.detail ?? dayLabel(at), body: statusHtml(validated) + markdownToHtml(text) });
}

async function sharePdf(page: PdfPage) {
  const { uri } = await Print.printToFileAsync({ html: pdfPage(page, STYLE) });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Exporter en PDF' });
  }
}
