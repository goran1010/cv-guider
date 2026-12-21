import {
  FileText,
  GraduationCap,
  Newspaper,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import type { Resource } from "../../../core/index.ts";
import { siteOf } from "../../../utils/format.ts";
import type { IconTone } from "../../sharedComponents/IconTile.tsx";

// the icon says what kind of source it is, the color whether the person added it
export function sourceLook(resource: Resource): {
  icon: LucideIcon;
  tone: IconTone;
} {
  const isOwn = resource.origin === "user";
  if (resource.kind === "note") return { icon: StickyNote, tone: "accent" };
  if (resource.kind === "file") return { icon: FileText, tone: "accent" };
  return siteOf(resource.url) === "theodinproject.com"
    ? { icon: GraduationCap, tone: isOwn ? "accent" : "amber" }
    : { icon: Newspaper, tone: isOwn ? "accent" : "sky" };
}
