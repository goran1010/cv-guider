import { pdf } from "@react-pdf/renderer";
import type { CvDocument } from "../../../core/index.ts";
import { CvPdf } from "../CvPdf.tsx";
import { registerFonts } from "./fonts.ts";
import bold from "../fonts/Carlito-Bold.ttf?url";
import regular from "../fonts/Carlito-Regular.ttf?url";

// the entry the app loads on demand: the renderer and fonts are about 2 MB
export async function renderCvPdf(cv: CvDocument): Promise<Blob> {
  registerFonts({ regular, bold });
  return pdf(<CvPdf cv={cv} />).toBlob();
}
