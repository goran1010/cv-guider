import {
  Globe,
  LayoutList,
  PenLine,
  Ruler,
  ScanText,
  Tag,
  TextQuote,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { GuidelineCategory } from "../../../core/index.ts";

export const CATEGORY_LABELS: Record<GuidelineCategory, string> = {
  structure: "Structure",
  content: "Content",
  wording: "Wording",
  length: "Length",
  formatting: "Formatting",
  ats: "Applicant tracking systems",
  market: "Country or market",
  other: "Other",
};

export const CATEGORY_ICONS: Record<GuidelineCategory, LucideIcon> = {
  structure: LayoutList,
  content: TextQuote,
  wording: PenLine,
  length: Ruler,
  formatting: Type,
  ats: ScanText,
  market: Globe,
  other: Tag,
};
