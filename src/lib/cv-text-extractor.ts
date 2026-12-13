import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';

export async function extractWordDocumentText(
  buffer: Buffer,
  fileType: 'doc' | 'docx'
): Promise<string> {
  if (fileType === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  const extractor = new WordExtractor();
  const doc = await extractor.extract(buffer);
  const parts = [doc.getHeaders?.() ?? '', doc.getBody(), doc.getFooters?.() ?? '']
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.join('\n\n').trim();
}
