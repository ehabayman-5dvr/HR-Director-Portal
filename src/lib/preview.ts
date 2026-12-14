import mammoth from 'mammoth';
import sanitizeHtml from 'sanitize-html';
import { extractWordDocumentText } from '@/lib/cv-text-extractor';
import type { SupportedFileType } from '@/lib/file-validation';
import {
  downloadFileBuffer,
  getSignedDownloadUrl,
  getSignedPreviewUrl,
} from '@/lib/storage';

export const PREVIEW_URL_TTL_SECONDS = 300;

export type DocumentPreviewPayload =
  | {
      fileType: 'pdf';
      fileName: string;
      previewUrl: string;
      downloadUrl: string;
      expiresAt: string;
    }
  | {
      fileType: 'docx';
      fileName: string;
      html: string;
      downloadUrl: string;
      expiresAt: string;
    }
  | {
      fileType: 'doc';
      fileName: string;
      text: string;
      downloadUrl: string;
      expiresAt: string;
    };

const DOCX_ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'sub',
  'sup',
  'blockquote',
  'pre',
  'code',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'a',
  'span',
  'div',
];

/**
 * Strips scripts, inline event handlers, unsafe URLs, and disallowed elements
 * from mammoth-generated DOCX HTML before rendering in HR browsers.
 */
export function sanitizeDocxHtml(rawHtml: string): string {
  return sanitizeHtml(rawHtml, {
    allowedTags: DOCX_ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      th: ['colspan', 'rowspan'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: {
      a: ['http', 'https', 'mailto', 'tel'],
    },
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (_tagName, attribs) => ({
        tagName: 'a',
        attribs: {
          ...attribs,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }),
    },
  });
}

function asSupportedFileType(value: string): SupportedFileType {
  if (value === 'pdf' || value === 'docx' || value === 'doc') {
    return value;
  }
  throw new Error(`Unsupported file type for preview: ${value}`);
}

/**
 * Builds a format-appropriate inline preview payload + short-lived signed
 * original-file download URL without server-side PDF conversion.
 */
export async function buildDocumentPreview(doc: {
  storageKey: string;
  fileName: string;
  fileType: string;
}): Promise<DocumentPreviewPayload> {
  const fileType = asSupportedFileType(doc.fileType);
  const expiresAt = new Date(Date.now() + PREVIEW_URL_TTL_SECONDS * 1000).toISOString();

  if (fileType === 'pdf') {
    const [previewUrl, downloadUrl] = await Promise.all([
      getSignedPreviewUrl(doc.storageKey, PREVIEW_URL_TTL_SECONDS),
      getSignedDownloadUrl(doc.storageKey, doc.fileName, PREVIEW_URL_TTL_SECONDS),
    ]);

    return {
      fileType: 'pdf',
      fileName: doc.fileName,
      previewUrl,
      downloadUrl,
      expiresAt,
    };
  }

  if (fileType === 'docx') {
    const [buffer, downloadUrl] = await Promise.all([
      downloadFileBuffer(doc.storageKey),
      getSignedDownloadUrl(doc.storageKey, doc.fileName, PREVIEW_URL_TTL_SECONDS),
    ]);
    const converted = await mammoth.convertToHtml({ buffer });
    const html = sanitizeDocxHtml(converted.value);

    return {
      fileType: 'docx',
      fileName: doc.fileName,
      html,
      downloadUrl,
      expiresAt,
    };
  }

  const [buffer, downloadUrl] = await Promise.all([
    downloadFileBuffer(doc.storageKey),
    getSignedDownloadUrl(doc.storageKey, doc.fileName, PREVIEW_URL_TTL_SECONDS),
  ]);
  const text = await extractWordDocumentText(buffer, 'doc');

  return {
    fileType: 'doc',
    fileName: doc.fileName,
    text,
    downloadUrl,
    expiresAt,
  };
}
