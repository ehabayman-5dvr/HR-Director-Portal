export const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx'] as const;
export type SupportedFileType = (typeof ALLOWED_EXTENSIONS)[number];

export const MAX_CV_FILE_BYTES = 5 * 1024 * 1024; // 5 MB (5,242,880 bytes)

export const CANONICAL_MIME_TYPES: Record<SupportedFileType, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export type CvValidationResult =
  | {
      ok: true;
      fileType: SupportedFileType;
      contentType: string;
      sizeBytes: number;
      sanitizedFileName: string;
    }
  | {
      ok: false;
      error: string;
    };

export function getExtension(fileName: string): SupportedFileType | null {
  const cleaned = fileName.trim().toLowerCase();
  const lastDot = cleaned.lastIndexOf('.');
  if (lastDot < 0 || lastDot === cleaned.length - 1) {
    return null;
  }
  const ext = cleaned.slice(lastDot + 1);
  if (ext === 'pdf' || ext === 'doc' || ext === 'docx') {
    return ext;
  }
  return null;
}

export function sanitizeFileName(fileName: string): string {
  const baseName = fileName.split(/[/\\]/).pop() ?? '';
  const cleaned = baseName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 200) : 'cv';
}

export function detectFileTypeFromMagicBytes(buffer: Buffer): SupportedFileType | null {
  if (buffer.length < 4) {
    return null;
  }

  // %PDF-
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'pdf';
  }

  // ZIP local file header PK\x03\x04 (DOCX is an OOXML ZIP archive)
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return 'docx';
  }

  // OLE2 Compound File Binary Format (legacy .doc)
  if (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 &&
    buffer[5] === 0xb1 &&
    buffer[6] === 0x1a &&
    buffer[7] === 0xe1
  ) {
    return 'doc';
  }

  return null;
}

/**
 * Client-safe validation (extension and size limit) before upload.
 */
export function validateCvFileClient(file: { name: string; size: number }):
  | { ok: true; fileType: SupportedFileType; sanitizedFileName: string }
  | { ok: false; error: string } {
  const fileType = getExtension(file.name);
  if (!fileType) {
    return {
      ok: false,
      error: 'Unsupported file type. Please upload a PDF, DOC, or DOCX file.',
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: 'The selected file is empty.',
    };
  }

  if (file.size > MAX_CV_FILE_BYTES) {
    return {
      ok: false,
      error: 'File exceeds the 5 MB maximum size limit.',
    };
  }

  return {
    ok: true,
    fileType,
    sanitizedFileName: sanitizeFileName(file.name),
  };
}

/**
 * Authoritative server-side validation checking extension, 5 MB limit, and magic bytes.
 */
export function validateCvFileBuffer(fileName: string, buffer: Buffer): CvValidationResult {
  const fileType = getExtension(fileName);
  if (!fileType) {
    return {
      ok: false,
      error: 'Unsupported file type. Only PDF, DOC, and DOCX files are accepted.',
    };
  }

  if (buffer.length === 0) {
    return {
      ok: false,
      error: 'Uploaded file is empty.',
    };
  }

  if (buffer.length > MAX_CV_FILE_BYTES) {
    return {
      ok: false,
      error: 'File exceeds the 5 MB maximum size limit.',
    };
  }

  const detected = detectFileTypeFromMagicBytes(buffer);
  if (detected !== fileType) {
    return {
      ok: false,
      error: `File contents do not match a valid .${fileType.toUpperCase()} document.`,
    };
  }

  return {
    ok: true,
    fileType,
    contentType: CANONICAL_MIME_TYPES[fileType],
    sizeBytes: buffer.length,
    sanitizedFileName: sanitizeFileName(fileName),
  };
}
