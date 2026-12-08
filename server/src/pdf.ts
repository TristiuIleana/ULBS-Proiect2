import { createRequire } from 'node:module';
import { Readable } from 'node:stream';
import { Catalog } from './domain';

type PdfDocument = Readable & { end(): void };
interface PdfOptions {
  info: { title: string };
  content: Array<{ text: string; fontSize?: number; bold?: boolean; margin?: number[] }>;
}
type Font = { normal: Buffer; bold: Buffer };
type Printer = { createPdfKitDocument(options: PdfOptions): PdfDocument };

const load = createRequire(__filename);
const PdfPrinter = load('pdfmake') as new (fonts: Record<string, Font>) => Printer;
const fonts = load('pdfmake/build/vfs_fonts.js') as Record<string, string>;
const printer = new PdfPrinter({
  Roboto: {
    normal: Buffer.from(fonts['Roboto-Regular.ttf'], 'base64'),
    bold: Buffer.from(fonts['Roboto-Medium.ttf'], 'base64')
  }
});

export function optionsPdf(catalog: Catalog, grade: string, options: string[]) {
  const schools = new Map(catalog.schools.map((school) => [school.id, school.name]));
  const latest = new Map(catalog.offerings.toSorted((a, b) => a.year - b.year).map((offering) => [offering.seriesId, offering]));
  const entries = options.map((id, index) => {
    const offering = latest.get(id);
    const label = offering
      ? `${offering.name} · ${schools.get(offering.schoolId)} · cod ${offering.code} (${offering.year})`
      : 'Specializare indisponibilă în catalog';
    return { text: `${index + 1}. ${label}`, margin: [0, 0, 0, 8] };
  });
  const title = 'Lista de opțiuni pentru admitere · Sibiu';
  const document = printer.createPdfKitDocument({
    info: { title },
    content: [
      { text: title, fontSize: 22, bold: true, margin: [0, 0, 0, 12] },
      { text: `Media folosită: ${grade.replace('.', ',')}`, margin: [0, 0, 0, 16] },
      ...entries,
      { text: 'Verifică opțiunile și codurile în broșura oficială pentru anul admiterii.', margin: [0, 12, 0, 0] }
    ]
  });
  document.end();
  return document;
}
