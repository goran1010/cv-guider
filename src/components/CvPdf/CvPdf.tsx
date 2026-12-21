import {
  Document,
  Image,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { Fragment, type ReactNode } from "react";
import {
  cvLabels,
  isPhoto,
  type BulletSectionKind,
  type CvDocument,
  type CvEntry,
  type CvLink,
  type CvSection,
} from "../../core/index.ts";
import { FONT_FAMILY } from "./utils/fonts.ts";

const ACCENT = "#1f4e79";
const INK = "#1f2933";
const MUTED = "#52606d";
const RULE = "#c5d3e3";
const BODY_SIZE = 10.5;
// Every block of text sets its own font size next to this. react-pdf turns a
// line height into points using the font size of the style it's set in (18 by
// default), and drops the page numbers under a page that sets one.
const LEADING = 1.35;

const styles = StyleSheet.create({
  page: {
    fontFamily: FONT_FAMILY,
    fontSize: BODY_SIZE,
    color: INK,
    paddingTop: 36,
    paddingBottom: 44,
    paddingHorizontal: 50,
  },
  header: {
    flexDirection: "row",
    paddingBottom: 8,
    borderBottomWidth: 1.5,
    borderBottomColor: ACCENT,
  },
  identity: { flexGrow: 1, flexShrink: 1 },
  photo: {
    width: 75,
    height: 75,
    marginLeft: 16,
    borderRadius: 4,
    objectFit: "cover",
  },
  name: {
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  headline: {
    marginTop: 4,
    fontSize: BODY_SIZE,
    lineHeight: LEADING,
    fontWeight: 700,
    color: ACCENT,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  contact: { marginTop: 5, fontSize: 9.5, lineHeight: LEADING, color: MUTED },
  contactMore: {
    marginTop: 1,
    fontSize: 9.5,
    lineHeight: LEADING,
    color: MUTED,
  },
  link: { color: ACCENT, textDecoration: "none" },
  summary: { marginTop: 10, fontSize: BODY_SIZE, lineHeight: LEADING },
  section: { marginTop: 12 },
  sectionTitle: {
    fontWeight: 700,
    fontSize: BODY_SIZE,
    lineHeight: LEADING,
    color: ACCENT,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    paddingBottom: 2,
    marginBottom: 2,
    borderBottomWidth: 0.75,
    borderBottomColor: RULE,
  },
  entryHead: {
    marginTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  entryTitle: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: 700,
    lineHeight: LEADING,
  },
  entrySubtitle: { fontSize: BODY_SIZE, fontWeight: 400 },
  period: {
    marginLeft: 12,
    marginTop: 1.5,
    fontSize: 9,
    lineHeight: LEADING,
    color: MUTED,
  },
  links: { fontSize: 9.5, lineHeight: LEADING, color: MUTED },
  technologies: { fontSize: 9.5, lineHeight: LEADING, color: MUTED },
  bullet: { flexDirection: "row", marginTop: 2 },
  bulletMark: {
    width: 11,
    fontSize: BODY_SIZE,
    lineHeight: LEADING,
    color: ACCENT,
  },
  bulletText: { flex: 1, fontSize: BODY_SIZE, lineHeight: LEADING },
  line: { marginTop: 3, fontSize: BODY_SIZE, lineHeight: LEADING },
  strong: { fontWeight: 700 },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 50,
    right: 50,
    fontSize: 8.5,
    color: MUTED,
    textAlign: "right",
  },
});

// only web links become clickable; anything else in the profile prints as text
function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function joined(parts: ReactNode[], separator: string): ReactNode[] {
  return parts.map((part, index) => (
    // parts are fixed for one render; their order is their identity
    // eslint-disable-next-line react-x/no-array-index-key
    <Fragment key={index}>
      {index > 0 && separator}
      {part}
    </Fragment>
  ));
}

function WebLink({ url, children }: { url: string; children: ReactNode }) {
  return isWebUrl(url) ? (
    <Link src={url} style={styles.link}>
      {children}
    </Link>
  ) : (
    children
  );
}

function Header({ cv }: { cv: CvDocument }) {
  const { email, phone, location, links } = cv.contact;
  const reach: ReactNode[] = [
    ...(location === undefined ? [] : [location]),
    ...(phone === undefined ? [] : [phone]),
    ...(email === undefined
      ? []
      : [
          <Link key="email" src={`mailto:${email}`} style={styles.link}>
            {email}
          </Link>,
        ]),
  ];
  const web = links.map(({ url }) => (
    <WebLink key={url} url={url}>
      {displayUrl(url)}
    </WebLink>
  ));

  return (
    <View style={styles.header}>
      <View style={styles.identity}>
        <Text style={styles.name}>{cv.name}</Text>
        {cv.headline !== undefined && (
          <Text style={styles.headline}>{cv.headline}</Text>
        )}
        {reach.length > 0 && (
          <Text style={styles.contact}>{joined(reach, "  |  ")}</Text>
        )}
        {web.length > 0 && (
          <Text style={reach.length > 0 ? styles.contactMore : styles.contact}>
            {joined(web, "  |  ")}
          </Text>
        )}
      </View>
      {isPhoto(cv.photo) && <Image src={cv.photo} style={styles.photo} />}
    </View>
  );
}

// a project's address is worth reading, on paper too; a certificate's is an opaque one
function entryLinks(links: CvLink[], kind: BulletSectionKind): ReactNode[] {
  return links.map(({ label, url }) => (
    <WebLink key={url} url={url}>
      {kind === "projects" ? displayUrl(url) : label}
    </WebLink>
  ));
}

function Entry({
  entry,
  kind,
  heading,
  technologies,
}: {
  entry: CvEntry;
  kind: BulletSectionKind;
  heading?: ReactNode;
  technologies: string;
}) {
  const whereAndWhen = [entry.location, entry.period].filter(
    (part) => part !== undefined,
  );

  const [firstBullet, ...otherBullets] = entry.bullets;
  const bullet = (text: string, index: number) => (
    // bullets are text with no identity of their own
    <View key={index} style={styles.bullet} wrap={false}>
      <Text style={styles.bulletMark}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );

  return (
    <>
      {/* the heading never ends a page on its own: it moves with its first bullet */}
      <View wrap={false}>
        {heading}
        <View style={styles.entryHead}>
          <Text style={styles.entryTitle}>
            {entry.title}
            {entry.subtitle !== undefined && (
              <Text style={styles.entrySubtitle}>, {entry.subtitle}</Text>
            )}
          </Text>
          {whereAndWhen.length > 0 && (
            <Text style={styles.period}>{whereAndWhen.join("  ·  ")}</Text>
          )}
        </View>
        {entry.links.length > 0 && (
          <Text style={styles.links}>
            {joined(entryLinks(entry.links, kind), "  ·  ")}
          </Text>
        )}
        {entry.technologies.length > 0 && (
          <Text style={styles.technologies}>
            {technologies}: {entry.technologies.join(", ")}
          </Text>
        )}
        {firstBullet !== undefined && bullet(firstBullet, 0)}
      </View>
      {otherBullets.map((text, index) => bullet(text, index + 1))}
    </>
  );
}

// a section title never ends a page on its own: it moves with the first line under it
function withHeading(heading: ReactNode, lines: ReactNode[]): ReactNode[] {
  const [first, ...rest] = lines;
  return [
    <View key="lead" wrap={false}>
      {heading}
      {first}
    </View>,
    ...rest,
  ];
}

function SectionBody({
  section,
  technologies,
}: {
  section: CvSection;
  technologies: string;
}) {
  const heading = <Text style={styles.sectionTitle}>{section.title}</Text>;

  switch (section.kind) {
    case "skills":
      return withHeading(
        heading,
        section.groups.map(({ id, name, skills }) => (
          <Text key={id} style={styles.line}>
            <Text style={styles.strong}>{name}: </Text>
            {skills.join(", ")}
          </Text>
        )),
      );
    case "languages":
      return withHeading(heading, [
        <Text key="languages" style={styles.line}>
          {joined(
            section.languages.map(({ id, language, level }) => (
              <Text key={id}>
                {language}: {level}
              </Text>
            )),
            "  ·  ",
          )}
        </Text>,
      ]);
    default:
      return section.entries.length === 0
        ? heading
        : section.entries.map((entry, index) => (
            <Entry
              key={entry.id}
              entry={entry}
              kind={section.kind}
              heading={index === 0 ? heading : undefined}
              technologies={technologies}
            />
          ));
  }
}

// one A4 column with conventional headings and real text, so applicant
// tracking systems read it as written
export function CvPdf({ cv }: { cv: CvDocument }) {
  const labels = cvLabels(cv.language);
  const title = cv.name.trim() === "" ? "CV" : `${cv.name} - CV`;

  return (
    <Document
      title={title}
      author={cv.name}
      creator="CVGuider"
      producer="CVGuider"
      language={cv.language}
    >
      <Page size="A4" style={styles.page}>
        <Header cv={cv} />
        {cv.summary !== undefined && (
          <Text style={styles.summary}>{cv.summary}</Text>
        )}
        {cv.sections.map((section, index) => (
          // sections can repeat a kind and carry no ID; their order is their identity
          // eslint-disable-next-line react-x/no-array-index-key
          <View key={index} style={styles.section}>
            <SectionBody section={section} technologies={labels.technologies} />
          </View>
        ))}
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            totalPages > 1
              ? `${String(pageNumber)} / ${String(totalPages)}`
              : ""
          }
        />
      </Page>
    </Document>
  );
}
