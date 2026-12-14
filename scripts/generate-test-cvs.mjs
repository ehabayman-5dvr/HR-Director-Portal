import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mammoth = require('mammoth');
const WordExtractor = require('word-extractor');

const OUT_DIR = path.resolve(process.cwd(), 'test-fixtures', 'cvs');

// ---------------------------------------------------------------------------
// 1. Minimal Valid PDF 1.4 Generator (Type1 Helvetica, multi-line text stream)
// ---------------------------------------------------------------------------
function escapePdfText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildTextPdf(lines) {
  const ops = ['BT', '/F1 11 Tf', '54 750 Td', '15 TL'];
  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      ops.push(`(${escaped}) Tj`);
    } else {
      ops.push(`T* (${escaped}) Tj`);
    }
  });
  ops.push('ET');
  const streamContent = ops.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

// ---------------------------------------------------------------------------
// 2. Minimal Valid OOXML ZIP (.docx) Generator (Store compression + CRC32)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function escapeXml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.from(entry.data, 'utf8');
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8); // store
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function buildDocx(paragraphs) {
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '</Types>';

  const rels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>';

  const bodyXml = paragraphs
    .map((p) => `<w:p><w:r><w:t>${escapeXml(p)}</w:t></w:r></w:p>`)
    .join('');

  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body>${bodyXml}</w:body>` +
    '</w:document>';

  return buildZip([
    { name: '[Content_Types].xml', data: contentTypes },
    { name: '_rels/.rels', data: rels },
    { name: 'word/document.xml', data: documentXml },
  ]);
}

// ---------------------------------------------------------------------------
// 3. Minimal Valid OLE2 Binary Word 97-2003 (.doc) Generator
// ---------------------------------------------------------------------------
function writeDirEntry(buf, index, opts) {
  const off = index * 128;
  if (opts.name) {
    const nameBytes = Buffer.from(opts.name, 'utf16le');
    nameBytes.copy(buf, off);
    buf.writeInt16LE(nameBytes.length + 2, off + 64);
  } else {
    buf.writeInt16LE(0, off + 64);
  }
  buf.writeInt8(opts.type, off + 66);
  buf.writeInt8(opts.nodeColor ?? 1, off + 67);
  buf.writeInt32LE(opts.left ?? -1, off + 68);
  buf.writeInt32LE(opts.right ?? -1, off + 72);
  buf.writeInt32LE(opts.storageDirId ?? -1, off + 76);
  buf.writeInt32LE(opts.secId ?? -1, off + 116);
  buf.writeInt32LE(opts.size ?? 0, off + 120);
}

function buildDoc(text) {
  const STREAM_SECTORS = 8; // 8 * 512 = 4096 bytes (>= shortStreamMax)
  const TEXT_OFFSET = 0x0400;
  const maxChars = (4096 - TEXT_OFFSET) / 2;
  if (text.length > maxChars) {
    throw new Error(`DOC fixture text exceeds ${maxChars} chars.`);
  }

  // WordDocument stream (4096 bytes)
  const wordDocStream = Buffer.alloc(STREAM_SECTORS * 512);
  wordDocStream.writeUInt16LE(0xa5ec, 0x0000); // FIB magic
  wordDocStream.writeUInt16LE(0x0000, 0x000a); // flags: use 0Table
  wordDocStream.writeUInt32LE(TEXT_OFFSET, 0x0018); // fcMin
  wordDocStream.writeUInt32LE(text.length, 0x004c); // ccpText
  wordDocStream.writeUInt32LE(0, 0x01a2); // fcClx at offset 0 of 0Table
  Buffer.from(text, 'utf16le').copy(wordDocStream, TEXT_OFFSET);

  // 0Table stream (4096 bytes) with 1 UTF-16LE piece table entry
  const tableStream = Buffer.alloc(STREAM_SECTORS * 512);
  tableStream.writeUInt8(2, 0); // clx piece table flag
  tableStream.writeUInt32LE(16, 1); // pieceTableSize = 4 + 12 * 1
  tableStream.writeUInt32LE(0, 5); // CP[0] = 0
  tableStream.writeUInt32LE(text.length, 9); // CP[1] = text.length
  tableStream.writeUInt16LE(0, 13); // PCD flags
  tableStream.writeUInt32LE(TEXT_OFFSET, 15); // startFilePos (unicode bit 30 = 0)

  // OLE2 Header (512 bytes)
  const header = Buffer.alloc(512);
  Buffer.from('D0CF11E0A1B11AE1', 'hex').copy(header, 0);
  header.writeInt16LE(0x003e, 24);
  header.writeInt16LE(0x0003, 26);
  header.writeInt16LE(-2, 28); // little-endian BOM (0xFFFE)
  header.writeInt16LE(9, 30); // secSize = 512
  header.writeInt16LE(6, 32); // shortSecSize = 64
  header.writeInt32LE(1, 44); // SATSize = 1 sector
  header.writeInt32LE(1, 48); // dirSecId = 1
  header.writeInt32LE(4096, 56); // shortStreamMax
  header.writeInt32LE(-2, 60); // SSATSecId = END_OF_CHAIN
  header.writeInt32LE(0, 64); // SSATSize
  header.writeInt32LE(-2, 68); // MSATSecId = END_OF_CHAIN
  header.writeInt32LE(0, 72); // MSATSize
  header.writeInt32LE(0, 76); // SAT sector 0
  for (let i = 1; i < 109; i++) {
    header.writeInt32LE(-1, 76 + i * 4);
  }

  // Sector 0: SAT
  const sat = Buffer.alloc(512);
  for (let i = 0; i < 128; i++) {
    sat.writeInt32LE(-1, i * 4);
  }
  sat.writeInt32LE(-3, 0); // Sector 0 = SAT
  sat.writeInt32LE(-2, 4); // Sector 1 = Directory
  for (let s = 2; s < 2 + STREAM_SECTORS; s++) {
    sat.writeInt32LE(s + 1 < 2 + STREAM_SECTORS ? s + 1 : -2, s * 4);
  }
  for (let s = 10; s < 10 + STREAM_SECTORS; s++) {
    sat.writeInt32LE(s + 1 < 10 + STREAM_SECTORS ? s + 1 : -2, s * 4);
  }

  // Sector 1: Directory Tree (4 entries x 128 bytes)
  const dir = Buffer.alloc(512);
  writeDirEntry(dir, 0, { name: 'Root Entry', type: 5, storageDirId: 1, secId: -2, size: 0 });
  writeDirEntry(dir, 1, {
    name: 'WordDocument',
    type: 2,
    right: 2,
    secId: 2,
    size: wordDocStream.length,
  });
  writeDirEntry(dir, 2, {
    name: '0Table',
    type: 2,
    secId: 10,
    size: tableStream.length,
  });
  writeDirEntry(dir, 3, { name: '', type: 0, secId: -1, size: 0 });

  return Buffer.concat([header, sat, dir, wordDocStream, tableStream]);
}

// ---------------------------------------------------------------------------
// 4. Generate & Self-Verify All 4 Test Fixtures
// ---------------------------------------------------------------------------
async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Fixture 1: Complete Graduated PDF (should pass as 'completed')
  const pdf1 = buildTextPdf([
    'Sara Ahmed',
    'Senior Product Designer',
    'Email: sara.ahmed@example.com | Phone: +20 10 4821 7730 | Location: Cairo, Egypt',
    '',
    'SUMMARY',
    'Senior Product Designer with 9 years of experience leading web and mobile design systems.',
    '',
    'EXPERIENCE',
    'Senior Product Designer - Instabug (2022 - Present)',
    '- Led the core dashboard redesign used by 30+ engineering teams.',
    '- Built and maintained the company design system in Figma.',
    'Product Designer - Fawry (2017 - 2022)',
    '- Designed high-volume fintech payment flows for web and mobile.',
    '- Conducted usability testing and user research across Egypt.',
    '',
    'EDUCATION',
    'B.Sc. Digital Media Engineering, German University in Cairo (2013 - 2017)',
    '',
    'SKILLS: Figma, Prototyping, User Research, Design Systems, Usability Testing',
    'LANGUAGES: Arabic, English',
  ]);

  // Fixture 2: Undergrad / Intern DOCX (tests mammoth + intern current_title exemption -> 'completed')
  const docx2 = buildDocx([
    'Youssef Nabil',
    'Computer Science Undergraduate | Seeking Summer Software Engineering Internship',
    'Email: youssef.nabil@student.guc.edu.eg | Phone: +20 11 2940 1122 | Alexandria, Egypt',
    'EDUCATION',
    'B.Sc. Computer Science & Engineering (Expected June 2027) - Alexandria University',
    'ACADEMIC PROJECTS & TRAINING',
    'Multiplayer VR Classroom Prototype (2026) - Built real-time 3D collaboration using Unity and C#.',
    'Campus Task Board Web App (2025) - Built TypeScript, React, and PostgreSQL full-stack app.',
    'SKILLS: Unity, C#, React, TypeScript, PostgreSQL, Git',
    'LANGUAGES: Arabic, English',
  ]);

  // Fixture 3: Legacy .DOC missing contact & location (tests word-extractor + needs_review gate)
  const doc3Text = [
    'Omar Khaled',
    'Backend Software Engineer',
    'EXPERIENCE',
    'Backend Software Engineer - Paymob (2023 - Present)',
    'Designed scalable Node.js and PostgreSQL payment microservices.',
    'Software Engineer - Swvl (2021 - 2023)',
    'Built TypeScript APIs, Redis caching, and Dockerized event pipelines.',
    'EDUCATION',
    'B.Sc. Computer Engineering, Cairo University (2021)',
    'SKILLS: Node.js, TypeScript, PostgreSQL, Docker, Redis',
    'LANGUAGES: Arabic, English',
  ].join('\r');
  const doc3 = buildDoc(doc3Text);

  // Fixture 4: Oversized 5.5 MB PDF (tests 5 MB limit rejection on client & server)
  const baseLargePdf = buildTextPdf([
    'Oversized Portfolio CV Fixture',
    'This valid PDF intentionally exceeds 5 MB to test client and server size rejection.',
  ]);
  const targetBytes = 5_767_168; // 5.5 MB (> 5,242,880 byte limit)
  const paddingNeeded = Math.max(0, targetBytes - baseLargePdf.length);
  const paddingLine = `% ${'X'.repeat(98)}\n`;
  const repeatCount = Math.ceil(paddingNeeded / paddingLine.length);
  const paddingBuf = Buffer.from(paddingLine.repeat(repeatCount).slice(0, paddingNeeded), 'utf8');
  const pdf4 = Buffer.concat([baseLargePdf, paddingBuf]);

  const files = [
    {
      name: '01-Sara_Ahmed_Senior_Product_Designer.pdf',
      buf: pdf1,
      expectation: 'PDF -> completed (needs_review: false)',
    },
    {
      name: '02-Youssef_Nabil_CS_Intern.docx',
      buf: docx2,
      expectation: 'DOCX -> mammoth + intern exemption -> completed',
    },
    {
      name: '03-Omar_Khaled_Backend_Engineer.doc',
      buf: doc3,
      expectation: 'DOC -> word-extractor -> needs_review (missing_contact, missing_location)',
    },
    {
      name: '04-Oversized_Portfolio_CV_6MB.pdf',
      buf: pdf4,
      expectation: 'Oversized PDF (5.5 MB) -> rejected by 5 MB limit',
    },
  ];

  for (const item of files) {
    await fs.writeFile(path.join(OUT_DIR, item.name), item.buf);
  }

  // Self-verify magic bytes & real parser extraction
  if (!pdf1.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('Fixture 1 PDF magic bytes check failed.');
  }
  if (!pdf4.subarray(0, 5).equals(Buffer.from('%PDF-')) || pdf4.length <= 5_242_880) {
    throw new Error('Fixture 4 oversized PDF check failed.');
  }

  const docxParsed = await mammoth.extractRawText({ buffer: docx2 });
  if (!docxParsed.value.includes('Youssef Nabil')) {
    throw new Error(`DOCX self-check failed: ${docxParsed.value}`);
  }

  const extractor = new WordExtractor();
  const docParsed = await extractor.extract(doc3);
  const docBody = docParsed.getBody();
  if (!docBody.includes('Omar Khaled')) {
    throw new Error(`DOC self-check failed: ${docBody}`);
  }

  console.log(`\nGenerated & verified 4 test CVs in: ${OUT_DIR}\n`);
  for (const item of files) {
    const sizeLabel =
      item.buf.length >= 1024 * 1024
        ? `${(item.buf.length / (1024 * 1024)).toFixed(2)} MB`
        : `${(item.buf.length / 1024).toFixed(1)} KB`;
    console.log(`- ${item.name} (${sizeLabel})`);
    console.log(`  Tests: ${item.expectation}`);
  }
  console.log('');
}

main().catch((err) => {
  console.error('Failed to generate test CV fixtures:', err);
  process.exit(1);
});
