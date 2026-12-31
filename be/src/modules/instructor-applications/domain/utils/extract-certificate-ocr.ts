import { createHash } from 'crypto';

export interface OcrFieldValue<T> {
  value: T;
  confidence: number | null;
}

export interface CertificateOcrScores {
  overall: number | null;
  listening: number | null;
  reading: number | null;
  writing: number | null;
  speaking: number | null;
}

export type CertificateDocumentType = 'IELTS_TRF' | 'TOEIC' | 'UNKNOWN';

export type CertificateTestType = 'ACADEMIC' | 'GENERAL_TRAINING';

export type CertificateCefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface CertificateOcrData {
  document_type: CertificateDocumentType;
  candidate_name: OcrFieldValue<string> | null;
  test_report_form_number: OcrFieldValue<string> | null;
  test_date: OcrFieldValue<string> | null;
  date_of_birth: OcrFieldValue<string> | null;
  test_type: OcrFieldValue<CertificateTestType> | null;
  issuing_organization: OcrFieldValue<string> | null;
  scores: CertificateOcrScores;
  cefr_level: CertificateCefrLevel | null;
  verification_status: 'UNVERIFIED';
  extraction_warnings: string[];
  document_image_hash: string | null;
  source?: 'INSTRUCTOR_UPLOAD';
}

const field = <T>(value: T | null | undefined): OcrFieldValue<T> | null =>
  value == null || value === '' ? null : { value, confidence: null };

const emptyScores = (): CertificateOcrScores => ({
  overall: null,
  listening: null,
  reading: null,
  writing: null,
  speaking: null,
});

// ---------------------------------------------------------------------------
// Markdown table normalization
// ---------------------------------------------------------------------------

// OCR trả về bảng dạng markdown: nhãn nằm ở ô header, giá trị nằm ở ô dòng
// kế bên nên mọi regex "nhãn ... giá trị" đều trượt. Gộp mỗi bảng thành các
// dòng "Header: value" để các bộ trích xuất phía dưới chạy nguyên vẹn.
const TABLE_SEPARATOR_CELL = /^:?-{2,}:?$/;

function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.length > 2 && t.startsWith('|') && t.endsWith('|');
}

function rowCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function flattenMarkdownTables(text: string): string {
  const output: string[] = [];
  let headers: string[] | null = null;

  for (const line of text.split('\n')) {
    if (!isTableRow(line)) {
      headers = null;
      output.push(line);
      continue;
    }

    const cells = rowCells(line);

    // Dòng đầu tiên của bảng là header, dòng kế là `---` phân cách.
    if (!headers) {
      headers = cells;
      continue;
    }
    if (cells.every((cell) => TABLE_SEPARATOR_CELL.test(cell))) continue;

    cells.forEach((cell, index) => {
      const header = headers?.[index];
      if (header && cell) output.push(`${header}: ${cell}`);
    });
  }

  return output.join('\n');
}


// ---------------------------------------------------------------------------
// Document type detection
// ---------------------------------------------------------------------------

function detectDocumentType(text: string): CertificateDocumentType {
  const t = text.toLowerCase();
  if (t.includes('toeic')) return 'TOEIC';
  const hasIelts = t.includes('ielts');
  const hasTrf =
    t.includes('test report form') ||
    t.includes('trf') ||
    /\b(candidate|test report)\b/.test(t);
  return hasIelts && hasTrf ? 'IELTS_TRF' : 'UNKNOWN';
}

// ---------------------------------------------------------------------------
// Field extraction helpers
// ---------------------------------------------------------------------------

function extractAfterLabel(
  text: string,
  labels: RegExp,
): string | null {
  const match = text.match(labels);
  if (!match) return null;
  const value = (match[1] ?? '').trim();
  return value || null;
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function normalizeDate(raw: string, dayFirst?: boolean): string | null {
  const cleaned = raw.trim();

  let m = cleaned.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }

  m = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    if (day > 12 && month > 12) return null;
    const useDayFirst = dayFirst ?? day > 12;
    const isoDay = useDayFirst ? day : month;
    const isoMonth = useDayFirst ? month : day;
    return `${m[3]}-${String(isoMonth).padStart(2, '0')}-${String(isoDay).padStart(2, '0')}`;
  }

  // "27-February-2026", "15 March 2026", "27 February 2026"
  m = cleaned.match(/^(\d{1,2})[-\s/]+([A-Za-z]{3,9})\.?,?[-\s/]+(\d{4})$/);
  if (m) {
    const monthNum = MONTHS[m[2].toLowerCase()];
    if (monthNum && Number(m[1]) >= 1 && Number(m[1]) <= 31) {
      return `${m[3]}-${String(monthNum).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
  }

  // "February 27, 2026", "February 27 2026"
  m = cleaned.match(/^([A-Za-z]{3,9})\.?[-\s/]+(\d{1,2}),?[-\s/]+(\d{4})$/);
  if (m) {
    const monthNum = MONTHS[m[1].toLowerCase()];
    if (monthNum && Number(m[2]) >= 1 && Number(m[2]) <= 31) {
      return `${m[3]}-${String(monthNum).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    }
  }

  return null;
}

export function parseCertificateTestDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return date.toISOString().slice(0, 10) === value ? date : null;
}

export function isFutureCertificateTestDate(
  value: string,
  now = new Date(),
): boolean {
  const date = parseCertificateTestDate(value);
  return date != null && date.getTime() > now.getTime() + 86_400_000;
}

function isValidIsoDate(value: string): boolean {
  const date = parseCertificateTestDate(value);
  return date != null && date.getTime() <= Date.now() + 10 * 365 * 86_400_000;
}

function extractDateAfterLabel(text: string, labels: RegExp): string | null {
  const raw = extractAfterLabel(text, labels);
  if (!raw) return null;
  const datePattern =
    /\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-\s/]+[A-Za-z]{3,9}[-\s/.,]+\d{4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})\b/;
  const dateMatch = raw.match(datePattern);
  if (!dateMatch) return null;
  const iso = normalizeDate(dateMatch[0]);
  return iso && isValidIsoDate(iso) ? iso : null;
}

function extractTestDate(text: string, documentType: CertificateDocumentType): string | null {
  const explicit = extractDateAfterLabel(
    text,
    /^[ \t]*(?:test[ \t]+date|date[ \t]+of[ \t]+(?:the[ \t]+)?test|exam[ \t]+date|ngày[ \t]+thi)[ \t]*[:–-]?[ \t]*([^\r\n]{1,40})/im,
  );
  if (explicit) return explicit;

  if (documentType === 'IELTS_TRF') {
    // The TRF test date sits between the centre and candidate numbers.
    // A second bare "Date" beside the TRF number is the report date.
    const header = text.match(/^[ \t]*cent(?:re|er)[ \t]+number[ \t]*:[^\r\n]*\r?\n[ \t]*date[ \t]*:[^\r\n]*\r?\n[ \t]*candidate[ \t]+number[ \t]*:/im)?.[0];
    return header ? extractDateAfterLabel(header, /^[ \t]*date[ \t]*:[ \t]*([^\r\n]{1,40})/im) : null;
  }
  return documentType === 'TOEIC'
    ? extractDateAfterLabel(text, /^[ \t]*date[ \t]*:[ \t]*([^\r\n]{1,40})/im)
    : null;
}

// Boilerplate that follows a name label but is not a person's name.
const NAME_BOILERPLATE =
  /^(?:sample|only|sample\s+only|certificate|certIFICATE|this|name|n\/a|none|test|candidate|student|participant|attendee)(?:\s+(?:only|copy|document|number|id))?$/i;

function isBoilerplateName(value: string): boolean {
  const v = value.trim();
  if (!v || /^\d+$/.test(v)) return true;
  return NAME_BOILERPLATE.test(v);
}

function cleanName(value: string): string {
  return value.replace(/\s{2,}/g, ' ').trim().slice(0, 255);
}

function extractCandidateName(text: string): string | null {
  // Bảng IELTS TRF tách họ và tên ra hai cột: "Family Name" + "First Name(s)".
  const family = extractAfterLabel(
    text,
    /^family\s*name\s*[:-]\s*([^\n]{1,60})/im,
  );
  const given = extractAfterLabel(
    text,
    /^first\s*name(?:\s*\(s\)|s)?\s*[:-]\s*([^\n]{1,60})/im,
  );
  const fromColumns = cleanName([family, given].filter(Boolean).join(' '));
  if (fromColumns && !isBoilerplateName(fromColumns)) return fromColumns;

  // "This is to certify that\nJane Smith" — the form used on TOEIC score reports.
  const certified = extractAfterLabel(
    text,
    /this\s+is\s+to\s+certify\s+that\s*[:-]?\s*([^\n]{2,80})/i,
  );
  if (certified && !isBoilerplateName(certified)) {
    return cleanName(certified);
  }

  const direct = extractAfterLabel(
    text,
    /(?:candidate\s*name|full\s*name|name)\s*[:-]?\s*([^\n]{2,80})/i,
  );
  if (direct && !isBoilerplateName(direct)) {
    return cleanName(direct);
  }

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 80);
  for (const line of lines) {
    if (!/^[A-ZÀ-Ỹ][A-ZÀ-Ỹ'\s]{2,60}$/.test(line)) continue;
    if (
      /IELTS|TOEIC|TOEFL|TEST|REPORT|FORM|BAND|SCORE|CERTIFICATE|ACHIEVEMENT|SAMPLE|ONLY/i.test(
        line,
      )
    ) {
      continue;
    }
    if (isBoilerplateName(line)) continue;
    return line.slice(0, 255);
  }
  return null;
}

function extractTrfNumber(text: string): string | null {
  // Ưu tiên số TRF thật: "Candidate ID" xuất hiện sớm hơn trong bảng nên
  // không được để nó giành match trước.
  const trf = extractAfterLabel(
    text,
    /(?:test\s*report\s*form\s*(?:number|no\.?)|trf\s*(?:number|no\.?))\s*[:\-#]?\s*([A-Z0-9-]{6,20})/i,
  );
  if (trf) return trf.toUpperCase();

  const candidateId = extractAfterLabel(
    text,
    /candidate\s*(?:id|reference)\s*[:\-#]?\s*([A-Z0-9-]{6,20})/i,
  );
  if (candidateId) return candidateId.toUpperCase();

  const bare = text.match(/\b([A-Z]{1,3}\d{6,14})\b/);
  return bare ? bare[1].toUpperCase() : null;
}

function extractToeicMetadata(rawText: string, text: string) {
  const nameLabel = /^(?:(?:candidate|full|test[ -]taker)[ \t]+name|name|họ[ \t]+(?:và[ \t]+)?tên)$/i;
  const numberLabel = /^(?:(?:certificate|(?:score[ \t]+)?report)[ \t]+(?:serial[ \t]+)?(?:number|no\.?)|số[ \t]+(?:chứng[ \t]+chỉ|phiếu[ \t]+điểm))$/i;
  const testDateLabel = /^(?:test[ \t]+date|date[ \t]+of[ \t]+(?:the[ \t]+)?test|exam[ \t]+date|ngày[ \t]+thi)$/i;
  const birthLabel = /^(?:date[ \t]+of[ \t]+birth|birth[ \t]+date|ngày[ \t]+sinh)$/i;
  const rows = rawText.split(/\r?\n/);
  const unbold = (value: string) => value.replace(/^\*\*(.+)\*\*$/, '$1').trim();

  function read(label: RegExp, parse: (value: string) => string | null): string | null {
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^([^:：]+)[:：][ \t]*(.+)$/);
      if (match && label.test(unbold(match[1].trim()))) {
        const value = parse(unbold(match[2]));
        if (value) return value;
      }
    }
    // The institutional score report puts bold values above their labels.
    for (let index = 1; index < rows.length; index++) {
      if (!isTableRow(rows[index]) || !isTableRow(rows[index - 1])) continue;
      const labels = rowCells(rows[index]);
      const values = rowCells(rows[index - 1]);
      const column = labels.findIndex((cell) => label.test(unbold(cell)));
      const above = values[column] ?? '';
      if (values.length !== labels.length || !/^\*\*.+\*\*$/.test(above)) continue;
      const value = parse(unbold(above));
      if (value) return value;
    }
    return null;
  }

  const date = (value: string): string | null => {
    const normalized = normalizeDate(value);
    return normalized && isValidIsoDate(normalized) ? normalized : null;
  };
  const name = (value: string): string | null =>
    /^\p{L}[\p{L}\p{M} .’'-]{1,79}$/u.test(value) && !isBoilerplateName(value)
      ? cleanName(value)
      : null;
  const certified = extractAfterLabel(text, /this\s+is\s+to\s+certify\s+that\s*[:-]?\s*([^\r\n]{2,80})/i);

  return {
    candidateName: read(nameLabel, name) ?? (certified && name(certified)),
    // Identification Number belongs to the candidate, not the score report.
    reportNumber: read(numberLabel, (value) => /^[A-Z0-9-]{4,30}$/i.test(value) && /\d/.test(value) ? value.toUpperCase() : null),
    testDate: read(testDateLabel, date) ?? extractTestDate(text, 'TOEIC'),
    dateOfBirth: read(birthLabel, date),
  };
}

function extractTestType(text: string): CertificateTestType | null {
  const t = text.toLowerCase();
  if (/\bgeneral\s*training\b/.test(t)) return 'GENERAL_TRAINING';
  if (/\bacademic\b/.test(t)) return 'ACADEMIC';
  return null;
}

function extractIssuingOrganization(text: string): string | null {
  const organizations = [
    'British Council',
    'IDP: IELTS',
    'IDP IELTS',
    'Cambridge Assessment English',
    'Cambridge University Press & Assessment',
    'IELTS Partners',
    'ETS',
  ];
  for (const org of organizations) {
    if (text.toLowerCase().includes(org.toLowerCase())) {
      return org;
    }
  }
  return extractAfterLabel(
    text,
    /^(?:issued\s+by|issuer|(?:issuing\s+)?organi[sz]ation|đơn\s+vị\s+cấp|cấp\s+bởi)[ \t]*[:：-][ \t]*([^\r\n]{3,80})/im,
  );
}

// ---------------------------------------------------------------------------
// Score extraction
// ---------------------------------------------------------------------------

function isBandScore(value: number): boolean {
  if (!Number.isFinite(value) || value < 0 || value > 9) return false;
  const scaled = value * 2;
  return Math.abs(scaled - Math.round(scaled)) < 1e-9;
}

// TOEIC Listening & Reading: each section 5–495, total 10–990, steps of 5.
function isToeicScore(value: number, max: number): boolean {
  if (!Number.isFinite(value) || value < 5 || value > max) return false;
  return value % 5 === 0;
}

function extractBandAfterLabel(
  text: string,
  labels: RegExp,
): number | null {
  const match = text.match(labels);
  if (!match) return null;
  const value = Number(match[1]);
  return isBandScore(value) ? value : null;
}

function extractIeltsScores(text: string): CertificateOcrScores {
  const scores = emptyScores();

  scores.listening = extractBandAfterLabel(
    text,
    /(?:listening|nghe)\s*(?:score|band)?\s*[:-]?\s*(\d(?:\.\d)?)/i,
  );
  scores.reading = extractBandAfterLabel(
    text,
    /(?:reading|đọc)\s*(?:score|band)?\s*[:-]?\s*(\d(?:\.\d)?)/i,
  );
  scores.writing = extractBandAfterLabel(
    text,
    /(?:writing|viết)\s*(?:score|band)?\s*[:-]?\s*(\d(?:\.\d)?)/i,
  );
  scores.speaking = extractBandAfterLabel(
    text,
    /(?:speaking|nói)\s*(?:score|band)?\s*[:-]?\s*(\d(?:\.\d)?)/i,
  );
  scores.overall = extractBandAfterLabel(
    text,
    /(?:overall(?:\s*band)?(?:\s*score)?|tổng\s*điểm(?:\s*band)?(?:\s*score)?|total(?:\s*band)?(?:\s*score)?)\s*[:-]?\s*(\d(?:\.\d)?)/i,
  );

  if (scores.overall == null) {
    const overallLine = text
      .split('\n')
      .find((line) => /\boverall\b|\bband\s*score\b|tổng\s*điểm/i.test(line));
    if (overallLine) {
      const numbers = overallLine.match(/\d(?:\.\d)?/g);
      for (const n of numbers ?? []) {
        const value = Number(n);
        if (isBandScore(value)) {
          scores.overall = value;
          break;
        }
      }
    }
  }

  if (scores.overall == null) {
    const bandMatch = text.match(/(?:band|overall)\s*(\d(?:\.\d)?)/i);
    if (bandMatch) {
      const value = Number(bandMatch[1]);
      if (isBandScore(value)) scores.overall = value;
    }
  }

  return scores;
}

// TOEIC Listening & Reading score report, e.g.
//   Listening 435
//   Reading 450
//   Total 885
function extractToeicScores(text: string): CertificateOcrScores {
  const scores = emptyScores();
  const lines = text.split(/\r?\n/)
    .map((line) => line.trim().replace(/^#{1,6}[ \t]+/, '').replace(/\*\*|__/g, '').trim())
    .filter(Boolean);

  const lineValue = (labels: RegExp, max: number): number | null => {
    for (const line of lines) {
      const match = line.match(labels);
      if (!match) continue;
      const value = Number(match[1]);
      if (isToeicScore(value, max) && (max !== 990 || value >= 10)) return value;
    }
    return null;
  };

  // OCR renders the chart as a heading followed by the scale and the score.
  const chartScore = (section: 'listening' | 'reading'): number | null => {
    const heading = lines.findIndex((line) => line.toLowerCase() === section);
    if (heading < 0) return null;
    const [label, first, second, third] = lines.slice(heading + 1, heading + 5);
    const inline = label?.match(/^your[ \t]+score[ \t]*[:：-]?[ \t]*(\d{1,3})$/i)?.[1];
    const scoreLabel = /^your[ \t]+score\s*[:：]?$/i;
    const beforeLabel = scoreLabel.test(first ?? '') &&
      (/^5[ \t]+495$/.test(second ?? '') || (second === '5' && third === '495'))
      ? label
      : undefined;
    if (!inline && !beforeLabel && !scoreLabel.test(label ?? '')) return null;

    // The printed 5 and 495 belong to the axis. The score can occur
    // between those markers or before the two markers, depending on OCR order.
    const separate = first === '5' && third === '495' ? second
      : second === '5' && third === '495' ? first : undefined;
    const grouped = first?.match(/^5[ \t]+(\d{1,3})[ \t]+495$/)?.[1]
      ?? first?.match(/^(\d{1,3})[ \t]+5[ \t]+495$/)?.[1];
    const score = inline ?? beforeLabel ?? separate ?? grouped;
    const value = /^\d{1,3}$/.test(score ?? '') ? Number(score) : NaN;
    return isToeicScore(value, 495) ? value : null;
  };

  scores.listening = lineValue(
    /\blistening\b\s*(?:score)?\s*[:：-]?\s*(?:your[ \t]+score\s*[:：-]?\s*)?(\d{1,3})\b(?!\s*(?:[-–%]|to\b))/i,
    495,
  ) ?? chartScore('listening');
  scores.reading = lineValue(
    /\breading\b\s*(?:score)?\s*[:：-]?\s*(?:your[ \t]+score\s*[:：-]?\s*)?(\d{1,3})\b(?!\s*(?:[-–%]|to\b))/i,
    495,
  ) ?? chartScore('reading');
  scores.overall = lineValue(
    /\b(?:total|overall)\b\s*(?:score)?\s*[:-]?\s*(\d{2,3})\b(?!\s*[-–%])/i,
    990,
  );
  if (scores.overall == null) {
    const total = Number(lines.join('\n').match(
      /^(?:total|overall)(?:[ \t]+|\n)score[ \t]*[:：]?[ \t]*\n(\d{2,3})$/im,
    )?.[1]);
    if (isToeicScore(total, 990) && total >= 10) scores.overall = total;
  }

  return scores;
}

function extractToeicScoresFromDocument(
  text: string,
  rawText: string,
): CertificateOcrScores {
  const scores = extractToeicScores(text);
  if (scores.listening != null && scores.reading != null && scores.overall != null) {
    return scores;
  }

  // On photographed certificates OCR can put the entire score chart in a
  // headerless Markdown table. Preserve the score labels and values by column.
  const tables = rawText.match(/(?:^[ \t]*\|[^\r\n]*\|[ \t]*(?:\r?\n|$)){2,}/gm) ?? [];
  for (const table of tables) {
    const columns: string[][] = [];
    for (const line of table.trim().split(/\r?\n/)) {
      const cells = rowCells(line);
      if (cells.every((cell) => TABLE_SEPARATOR_CELL.test(cell))) continue;
      cells.forEach((cell, index) => {
        (columns[index] ??= []).push(cell);
      });
    }

    const candidates = columns.map((column) => extractToeicScores(column.join('\n')));
    const read = (key: 'listening' | 'reading' | 'overall') => {
      const values = [...new Set(candidates.map((score) => score[key]).filter((value) => value != null))];
      return values.length === 1 ? values[0] : null;
    };
    const listening = scores.listening ?? read('listening');
    const reading = scores.reading ?? read('reading');
    const overall = scores.overall ?? read('overall');
    if (listening != null && reading != null && overall === listening + reading) {
      return { ...scores, listening, reading, overall };
    }
  }
  return scores;
}

function roundToHalfBand(value: number): number {
  return Math.round(value * 2) / 2;
}

// ---------------------------------------------------------------------------
// CEFR level — only read from what the certificate itself states.
// Never inferred from scores.
// ---------------------------------------------------------------------------

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

const CEFR_TOKEN = /\b(A1|A2|B1|B2|C1|C2)\b/i;

// Keywords that introduce a CEFR value — either naming CEFR directly,
// or a plain "level" label whose value is a CEFR token.
const CEFR_INTRODUCER =
  /(?:cefr|common\s+european\s+framework(?:\s+of\s+reference)?|khung\s+tham\s+chiếu|level|bậc|trình\s+độ)/i;

function asLevel(raw: string): CertificateCefrLevel | null {
  const level = raw.toUpperCase() as CertificateCefrLevel;
  return (CEFR_LEVELS as readonly string[]).includes(level) ? level : null;
}

function findLevelIn(window: string): CertificateCefrLevel | null {
  const token = window.match(CEFR_TOKEN);
  return token ? asLevel(token[1]) : null;
}

export function extractCefrLevel(text: string): CertificateCefrLevel | null {
  if (!text) return null;

  const normalized = text.replace(/\u00a0/g, ' ');

  // Cambridge / Goethe exam names that embed the level:
  // "C1 Advanced", "B2 First", "A2 Key"
  const exam = normalized.match(
    /\b(A1|A2|B1|B2|C1|C2)\s+(?:Key|Preliminary|First|Advanced|Proficiency|Goethe|Zertifikat)\b/i,
  );
  if (exam) return asLevel(exam[1]);

  // Scan line by line so an unrelated number elsewhere can't leak in.
  for (const line of normalized.split('\n')) {
    const intro = line.match(CEFR_INTRODUCER);
    if (!intro || intro.index == null) continue;
    const level = findLevelIn(line.slice(intro.index));
    if (level) return level;
  }

  // OCR often breaks between the label and its value. Allow a cross-line
  // window only for keywords that are unambiguous about naming CEFR —
  // generic "level" stays line-scoped to avoid false hits.
  const strong = normalized.match(
    /(?:cefr|common\s+european\s+framework(?:\s+of\s+reference)?|khung\s+tham\s+chiếu)/i,
  );
  if (strong?.index != null) {
    const level = findLevelIn(
      normalized.slice(strong.index, strong.index + 60),
    );
    if (level) return level;
  }

  return null;
}

// ---------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------

function buildWarnings(
  documentType: CertificateDocumentType,
  candidateName: string | null,
  trfNumber: string | null,
  testDate: string | null,
  scores: CertificateOcrScores,
): string[] {
  const warnings: string[] = [];

  if (documentType === 'UNKNOWN') {
    warnings.push('NOT_IELTS_TRF');
  }
  if (candidateName == null) warnings.push('MISSING_CANDIDATE_NAME');
  // Only IELTS reports carry a Test Report Form number.
  if (documentType === 'IELTS_TRF' && trfNumber == null) {
    warnings.push('MISSING_TRF_NUMBER');
  }
  if (testDate == null) warnings.push('MISSING_TEST_DATE');
  else if (isFutureCertificateTestDate(testDate)) warnings.push('INVALID_DATE');
  if (scores.overall == null) warnings.push('MISSING_OVERALL');

  if (documentType === 'TOEIC') {
    // TOEIC L&R reports two sections; Writing/Speaking are a separate test.
    const present = [scores.listening, scores.reading].filter(
      (v): v is number => v != null,
    );
    if (present.length === 0) {
      warnings.push('MISSING_COMPONENT_SCORES');
    } else if (present.length < 2) {
      warnings.push('INCOMPLETE_COMPONENT_SCORES');
    }
    if (present.length === 2 && scores.overall != null) {
      const sum = scores.listening! + scores.reading!;
      if (sum !== scores.overall) warnings.push('OVERALL_INCONSISTENT');
    }
    return warnings;
  }

  const components = [
    scores.listening,
    scores.reading,
    scores.writing,
    scores.speaking,
  ];
  const present = components.filter((v): v is number => v != null);
  if (present.length === 0) {
    warnings.push('MISSING_COMPONENT_SCORES');
  } else if (present.length < 4) {
    warnings.push('INCOMPLETE_COMPONENT_SCORES');
  }

  if (scores.overall != null && present.length === 4) {
    const avg = roundToHalfBand(
      (scores.listening! + scores.reading! + scores.writing! + scores.speaking!) / 4,
    );
    if (avg !== scores.overall) {
      warnings.push('OVERALL_INCONSISTENT');
    }
  }

  return warnings;
}

// ---------------------------------------------------------------------------
// Main extraction
// ---------------------------------------------------------------------------

export function extractCertificateOcr(
  ocrRawText: string | null | undefined,
  fileBuffer?: Buffer | null,
): CertificateOcrData {
  const text = flattenMarkdownTables(ocrRawText?.trim() ?? '');

  const documentType: CertificateDocumentType = text
    ? detectDocumentType(text)
    : 'UNKNOWN';

  const documentImageHash = fileBuffer?.length
    ? createHash('sha256').update(fileBuffer).digest('hex')
    : null;

  if (!text) {
    return {
      document_type: 'UNKNOWN',
      candidate_name: null,
      test_report_form_number: null,
      test_date: null,
      date_of_birth: null,
      test_type: null,
      issuing_organization: null,
      scores: emptyScores(),
      cefr_level: null,
      verification_status: 'UNVERIFIED',
      extraction_warnings: buildWarnings(
        'UNKNOWN',
        null,
        null,
        null,
        emptyScores(),
      ),
      document_image_hash: documentImageHash,
    };
  }

  const toeic = documentType === 'TOEIC' ? extractToeicMetadata(ocrRawText ?? '', text) : null;
  const candidateName = toeic ? toeic.candidateName : extractCandidateName(text);
  const trfNumber = toeic ? toeic.reportNumber : extractTrfNumber(text);
  const testDate = toeic ? toeic.testDate : extractTestDate(text, documentType);
  const dateOfBirth = toeic ? toeic.dateOfBirth : extractDateAfterLabel(
    text, /(?:date\s*of\s*birth|dob|birth\s*date)\s*[:-]?\s*([^\n]{0,40})/i,
  );
  const testType = extractTestType(text);
  const issuingOrganization = extractIssuingOrganization(text);
  const scores =
    documentType === 'IELTS_TRF'
      ? extractIeltsScores(text)
      : documentType === 'TOEIC'
        ? extractToeicScoresFromDocument(text, ocrRawText ?? '')
        : emptyScores();

  const extractionWarnings = buildWarnings(
    documentType,
    candidateName,
    trfNumber,
    testDate,
    scores,
  );

  return {
    document_type: documentType,
    candidate_name: field(candidateName),
    test_report_form_number: field(trfNumber),
    test_date: field(testDate),
    date_of_birth: field(dateOfBirth),
    test_type: field(testType),
    issuing_organization: field(issuingOrganization),
    scores,
    cefr_level: extractCefrLevel(text),
    verification_status: 'UNVERIFIED',
    extraction_warnings: extractionWarnings,
    document_image_hash: documentImageHash,
  };
}

export function certificateDisplayNameFromOcr(
  ocrData: CertificateOcrData,
  fallbackFileName: string,
): string {
  if (ocrData.document_type === 'IELTS_TRF') {
    const typeLabel =
      ocrData.test_type?.value === 'GENERAL_TRAINING'
        ? 'IELTS General Training — Test Report Form'
        : 'IELTS Academic — Test Report Form';
    return typeLabel.slice(0, 255);
  }
  if (ocrData.document_type === 'TOEIC') {
    return 'TOEIC Listening & Reading — Score Report';
  }
  return fallbackFileName.replace(/\.[^.]+$/, '').slice(0, 255);
}

export function recoverMissingToeicScores(
  previous: CertificateOcrData | null,
  rawText: string | null,
): CertificateOcrData | null {
  if (!rawText || previous?.document_type !== 'TOEIC') return previous;
  const { scores } = previous;
  if (scores.listening != null && scores.reading != null && scores.overall != null) return previous;

  const recovered = extractToeicScoresFromDocument(flattenMarkdownTables(rawText), rawText);
  const listening = scores.listening ?? recovered.listening;
  const reading = scores.reading ?? recovered.reading;
  const overall = scores.overall ?? recovered.overall;
  if (listening == null || reading == null || overall == null || listening + reading !== overall) {
    return previous;
  }

  return {
    ...previous,
    scores: { ...scores, listening, reading, overall },
    extraction_warnings: previous.extraction_warnings.filter((warning) =>
      !['MISSING_OVERALL', 'MISSING_COMPONENT_SCORES', 'INCOMPLETE_COMPONENT_SCORES', 'OVERALL_INCONSISTENT'].includes(warning),
    ),
  };
}

export function recoverPendingCertificateOcr(
  previous: CertificateOcrData | null,
  rawText: string | null,
): CertificateOcrData | null {
  const recovered = recoverMissingToeicScores(previous, rawText);
  if (!rawText || !recovered || recovered.document_type === 'UNKNOWN') return recovered;
  const text = flattenMarkdownTables(rawText);
  const toeic = recovered.document_type === 'TOEIC' ? extractToeicMetadata(rawText, text) : null;
  const testDate = recovered.test_date ?? field(toeic ? toeic.testDate : extractTestDate(text, recovered.document_type));
  const candidate = recovered.candidate_name ?? field(toeic?.candidateName);
  return {
    ...recovered,
    test_date: testDate,
    candidate_name: candidate,
    test_report_form_number: recovered.test_report_form_number ?? field(toeic?.reportNumber),
    date_of_birth: recovered.date_of_birth ?? field(toeic?.dateOfBirth),
    extraction_warnings: recovered.extraction_warnings.filter((warning) =>
      !(warning === 'MISSING_TEST_DATE' && testDate) &&
      !(warning === 'MISSING_CANDIDATE_NAME' && candidate),
    ),
  };
}

export function certificateOcrSummary(ocr: CertificateOcrData | null) {
  if (!ocr || ocr.document_type === 'UNKNOWN') return null;
  return {
    documentType: ocr.document_type,
    candidateName: ocr.candidate_name?.value ?? null,
    testDate: ocr.test_date?.value ?? null,
    credentialNumber: ocr.test_report_form_number?.value ?? null,
    cefrLevel: ocr.cefr_level ?? null,
    scores: ocr.scores,
    inconsistentScores: ocr.extraction_warnings?.includes('OVERALL_INCONSISTENT') ?? false,
  };
}

export function extractCertificateDetails(
  rawText: string,
  ocr = extractCertificateOcr(rawText),
) {
  const text = flattenMarkdownTables(rawText).normalize('NFC');
  const name = text.match(
    /^(?:certificate\s+(?:name|title)|course\s+name|tên\s+chứng\s+chỉ)[ \t]*[:：-][ \t]*([^\r\n]+)/im,
  )?.[1]?.trim();
  const heading = text.match(
    /^(?:certificate\s+of\s+(?:completion|achievement|participation|attendance|recognition)|chứng\s+(?:chỉ|nhận)\s+[^\r\n]+)\s*$/im,
  )?.[0]?.trim();
  const type =
    ocr.document_type === 'IELTS_TRF'
      ? ocr.test_type
        ? certificateDisplayNameFromOcr(ocr, '')
        : 'IELTS — Test Report Form'
      : ocr.document_type === 'TOEIC'
        ? 'TOEIC — Score Report'
        : null;
  const issuer = text.match(
    /^(?:issued\s+by|issuer|issuing\s+organi[sz]ation|đơn\s+vị\s+cấp|cấp\s+bởi)[ \t]*[:：-][ \t]*([^\r\n]+)/im,
  )?.[1]?.trim();
  const recognizedIssuer = ocr.issuing_organization?.value;
  const knownIssuer =
    ocr.document_type !== 'UNKNOWN' &&
    (recognizedIssuer !== 'ETS' || /\bETS\b/i.test(text))
      ? recognizedIssuer
      : null;

  function readDate(labels: RegExp): string | null {
    const match = text.match(labels);
    if (!match) return null;
    const [, label, value] = match;
    const dayFirst = /^(?:ngày|có)/i.test(label);
    const date = normalizeDate(value, dayFirst || undefined);
    const numeric = /^(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}$/.exec(value.trim());
    if (
      !dayFirst && numeric && Number(numeric[1]) <= 12 &&
      Number(numeric[2]) <= 12 && Number(numeric[1]) !== Number(numeric[2])
    ) {
      return null;
    }
    return date && parseCertificateTestDate(date) ? date : null;
  }

  const issuedAt = readDate(/^(date\s+of\s+issu(?:e|ance)|issue[d]?\s+date|issued\s+on|ngày\s+cấp)\s*[:：-]?\s*([^\r\n]+)/im);
  const expiresAt = readDate(/^(expir(?:y|ation)\s+date|expires\s+on|valid\s+(?:until|through)|ngày\s+hết\s+hạn|có\s+hiệu\s+lực\s+đến)\s*[:：-]?\s*([^\r\n]+)/im);

  return {
    certificateName: (name || type || heading)?.slice(0, 255) ?? null,
    issuer: (issuer || knownIssuer)?.slice(0, 255) ?? null,
    issuedAt,
    expiresAt: issuedAt && expiresAt && expiresAt < issuedAt ? null : expiresAt,
  };
}
