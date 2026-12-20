import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

const SLIDES_DIR = process.argv[2];
const OUT_PDF = process.argv[3];

if (!SLIDES_DIR || !OUT_PDF) {
  console.error('Usage: node scripts/build-pdf.mjs <slides_dir> <out_pdf>');
  process.exit(1);
}

const files = (await fs.readdir(SLIDES_DIR))
  .filter((f) => f.endsWith('.png'))
  .sort();

if (files.length === 0) {
  console.error('No PNG slides found in', SLIDES_DIR);
  process.exit(1);
}

const pdf = await PDFDocument.create();
pdf.setTitle('RadioTEDU × Togg — 29" Kokpit Arayüzü');
pdf.setAuthor('RadioTEDU');
pdf.setSubject('Togg TruOS 29" Panoramik Kokpit UI Sunumu');

// 16:9 widescreen PDF pages (960 x 540 pt -> 1920 x 1080 px = 144 DPI retina)
const PAGE_W = 960;
const PAGE_H = 540;

for (const file of files) {
  const bytes = await fs.readFile(path.join(SLIDES_DIR, file));
  const img = await pdf.embedPng(bytes);
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  page.drawImage(img, {
    x: 0,
    y: 0,
    width: PAGE_W,
    height: PAGE_H,
  });
}

const pdfBytes = await pdf.save();
await fs.writeFile(OUT_PDF, pdfBytes);
console.log(`Built ${OUT_PDF} (${files.length} pages, ${(pdfBytes.byteLength / 1024 / 1024).toFixed(2)} MB)`);
