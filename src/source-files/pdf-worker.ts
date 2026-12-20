import { GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

// PDFs are read in a worker of their own, so a bad one can't hold up the page
GlobalWorkerOptions.workerSrc = workerUrl;
