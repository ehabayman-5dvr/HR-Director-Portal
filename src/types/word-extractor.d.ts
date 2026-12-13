declare module 'word-extractor' {
  interface ExtractedWordDocument {
    getBody(): string;
    getHeaders?(): string;
    getFooters?(): string;
  }

  export default class WordExtractor {
    extract(input: string | Buffer): Promise<ExtractedWordDocument>;
  }
}
