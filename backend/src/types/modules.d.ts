declare module 'pdfkit' {
  import { EventEmitter } from 'events';

  interface PDFDocumentOptions {
    margin?: number;
  }

  class PDFDocument extends EventEmitter {
    constructor(options?: PDFDocumentOptions);
    fontSize(size: number): this;
    text(text: string, options?: { align?: string }): this;
    moveDown(lines?: number): this;
    end(): void;
  }

  export default PDFDocument;
}

declare module 'haversine-distance' {
  interface Point {
    latitude: number;
    longitude: number;
  }
  function haversine(a: Point, b: Point): number;
  export default haversine;
}
