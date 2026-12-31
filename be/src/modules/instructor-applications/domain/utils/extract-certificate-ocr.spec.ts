import {
  certificateDisplayNameFromOcr,
  certificateOcrSummary,
  extractCertificateDetails,
  extractCertificateOcr,
  recoverMissingToeicScores,
  recoverPendingCertificateOcr,
} from './extract-certificate-ocr';

const GENERAL_TRAINING_DATES = `IELTS GENERAL TRAINING — Test Report Form
This report is valid from the date of the test.

| Centre Number | Date | Candidate Number |
| --- | --- | --- |
| ZZ000 | 26/NOV/2022 | 100000 |

| Date of Birth | Sex |
| --- | --- |
| 24/08/2005 | F |

| Date | Test Report Form Number |
| --- | --- |
| 30/11/2022 | SAMPLE |`;

it('reads the General Training test date from the candidate header', () => {
  const result = extractCertificateOcr(GENERAL_TRAINING_DATES);
  expect(result.test_date?.value).toBe('2022-11-26');
  const previous = { ...result, test_date: null, extraction_warnings: ['MISSING_TEST_DATE'] };
  expect(recoverPendingCertificateOcr(previous, GENERAL_TRAINING_DATES)?.test_date?.value).toBe('2022-11-26');
  expect(extractCertificateOcr(GENERAL_TRAINING_DATES.replace('26/NOV/2022', '—')).test_date).toBeNull();
});

const TOEIC_CHART = `TOEIC LISTENING AND READING SCORE REPORT

### LISTENING

Your score
5
495
495

### READING

Your score
5
480
495

### TOTAL SCORE

975`;

describe('TOEIC score charts', () => {
  it('reads the values separately from the chart scale', () => {
    expect(extractCertificateOcr(TOEIC_CHART).scores).toEqual({
      overall: 975, listening: 495, reading: 480, writing: null, speaking: null,
    });
  });

  it('recovers older missing scores only when all three values agree', () => {
    const previous = extractCertificateOcr('TOEIC LISTENING AND READING SCORE REPORT');
    const recovered = recoverMissingToeicScores(previous, TOEIC_CHART);
    expect(recovered?.scores.overall).toBe(975);
    expect(recovered?.extraction_warnings).not.toContain('MISSING_OVERALL');
    expect(recoverMissingToeicScores(previous, TOEIC_CHART.replace('975', '970'))).toBe(previous);
    expect(recoverMissingToeicScores(previous, TOEIC_CHART.replace('480\n495', '495'))).toBe(previous);
  });

  const photographedChart = [
    'TOEIC LISTENING AND READING OFFICIAL SCORE CERTIFICATE',
    '**LISTENING**',
    'Your score: **445**',
    '5 495',
    '**READING**',
    'Your score',
    '430 5 495',
    '**TOTAL**',
    '**SCORE**',
    '**875**',
  ].join('\n');

  it('reads a photographed score certificate with inline, grouped and split values', () => {
    const result = extractCertificateOcr(photographedChart);
    expect(result.scores).toEqual({
      overall: 875, listening: 445, reading: 430, writing: null, speaking: null,
    });
  });

  it('fills the missing scores of an existing pending review from the OCR text', () => {
    const previous = extractCertificateOcr('TOEIC LISTENING AND READING OFFICIAL SCORE CERTIFICATE');
    const result = recoverPendingCertificateOcr(previous, photographedChart);
    expect(result?.scores).toMatchObject({ overall: 875, listening: 445, reading: 430 });
    expect(recoverMissingToeicScores(previous, photographedChart.replace('430 5 495', '5 495'))).toBe(previous);
  });

  it('reads Engine 3 output when the value precedes Your score and the axis is on one line', () => {
    const raw = 'TOEIC\n\n# LISTENING\n\n445\n\nYour score\n\n5 495\n\n# READING\n\n430\n\nYour score\n\n5 495\n\n# TOTAL SCORE\n\n875';
    const previous = extractCertificateOcr('TOEIC Official Score Certificate');
    const expected = { overall: 875, listening: 445, reading: 430, writing: null, speaking: null };
    expect(extractCertificateOcr(raw).scores).toEqual(expected);
    expect(recoverPendingCertificateOcr(previous, raw)?.scores).toEqual(expected);
    expect(extractCertificateOcr(raw.replace('430\n\n', '')).scores.reading).toBeNull();
  });

  it('recovers the three scores from separate columns of a headerless OCR table', () => {
    const raw = [
      'ETS TOEIC',
      '| | |',
      '| --- | --- |',
      '| Candidate details | **LISTENING** | **TOTAL SCORE** |',
      '| | Your score | |',
      '| | **445** | **875** |',
      '| | 5 | |',
      '| | 495 | |',
      '| | **READING** | |',
      '| | Your score | |',
      '| | **430** | |',
      '| | 5 | |',
      '| | 495 | |',
    ].join('\n');
    const previous = extractCertificateOcr('TOEIC Official Score Certificate');
    const expected = { overall: 875, listening: 445, reading: 430, writing: null, speaking: null };

    expect(extractCertificateOcr(raw).scores).toEqual(expected);
    expect(recoverPendingCertificateOcr(previous, raw)?.scores).toEqual(expected);
    expect(recoverMissingToeicScores(previous, raw.replace('**875**', '**870**'))).toBe(previous);
    expect(recoverMissingToeicScores(previous, raw.replace('**430**', ''))).toBe(previous);
  });
});

describe('TOEIC document layouts', () => {
  const institutional = `TOEIC LISTENING AND READING OFFICIAL SCORE REPORT

| | | |
| --- | --- | --- |
| **Sample Candidate** | | **1990/04/08** |
| Name | | Date of Birth |
| **999000123456** | | |
| Identification | | |
| Number | | |
| **2025/02/23** | | **2027/02/23** |
| Test Date | | Valid Until |`;

  it('reads values above the labels without turning the candidate ID into a report number', () => {
    const result = extractCertificateOcr(institutional);
    expect(result.candidate_name?.value).toBe('Sample Candidate');
    expect(result.test_date?.value).toBe('2025-02-23');
    expect(result.date_of_birth?.value).toBe('1990-04-08');
    expect(result.test_report_form_number).toBeNull();
    const existing = extractCertificateOcr('TOEIC Listening and Reading');
    expect(recoverPendingCertificateOcr(existing, institutional)).toMatchObject({
      candidate_name: { value: 'Sample Candidate' },
      test_date: { value: '2025-02-23' },
      test_report_form_number: null,
    });
  });

  it('reads the printed number from a labeled score certificate', () => {
    const result = extractCertificateOcr(`TOEIC Official Score Certificate
Full Name: Sample Candidate
Certificate No.: SCORE-7401
Identification Number: 999000123456
Test Date: 23 February 2025`);

    expect(result.candidate_name?.value).toBe('Sample Candidate');
    expect(result.test_date?.value).toBe('2025-02-23');
    expect(result.test_report_form_number?.value).toBe('SCORE-7401');
  });
});

describe('extractCertificateDetails', () => {
  it('reads labeled certificate metadata and Vietnamese dates', () => {
    expect(extractCertificateDetails([
      'Tên chứng chỉ: Kỹ năng giảng dạy',
      'Đơn vị cấp: Trung tâm đào tạo',
      'Ngày cấp: 05/06/2025',
      'Ngày hết hạn: 05/06/2027',
    ].join('\n'))).toEqual({
      certificateName: 'Kỹ năng giảng dạy',
      issuer: 'Trung tâm đào tạo',
      issuedAt: '2025-06-05',
      expiresAt: '2027-06-05',
    });
  });

  it('keeps test dates and ambiguous numeric dates out of issuance fields', () => {
    expect(extractCertificateDetails([
      'IELTS Test Report Form', 'Test Date: 25 May 2025',
      'British Council', 'Expiry Date: 05/06/2027',
    ].join('\n'))).toEqual({
      certificateName: 'IELTS — Test Report Form',
      issuer: 'British Council',
      issuedAt: null,
      expiresAt: null,
    });
  });

  it('does not invent a name or accept invalid dates', () => {
    expect(extractCertificateDetails('Certificate Name:\nIssued Date: 31 February 2025')).toEqual({
      certificateName: null,
      issuer: null,
      issuedAt: null,
      expiresAt: null,
    });
  });

  it('does not use a sentence about recognising organisations as the issuer', () => {
    expect(extractCertificateDetails([
      'IELTS Test Report Form',
      'Recognising organisations at http://ielts.ucles.org.uk',
    ].join('\n')).issuer).toBeNull();
  });
});

describe('certificateOcrSummary', () => {
  it('returns score values and leaves unread fields empty without exposing the raw OCR record', () => {
    const ocr = extractCertificateOcr([
      'TOEIC Listening and Reading Official Score Certificate',
      'Listening 495',
      'Reading 435',
      'Total Score 930',
    ].join('\n'));

    expect(certificateOcrSummary(ocr)).toEqual({
      documentType: 'TOEIC',
      candidateName: null,
      testDate: null,
      credentialNumber: null,
      cefrLevel: null,
      scores: { overall: 930, listening: 495, reading: 435, writing: null, speaking: null },
      inconsistentScores: false,
    });
    expect(certificateOcrSummary(null)).toBeNull();
  });
});

// Văn bản OCR thực tế từ một IELTS Academic Test Report Form — OCR.space trả
// về dạng markdown bảng, nhãn và giá trị nằm ở hai ô khác nhau.
const IELTS_TRF_MARKDOWN = `# IELTS™

Test Report Form

IELTS ACADEMIC

NOTE

| Centre Number | Test Date    | Candidate Number |
| :------------ | :----------- | :--------------- |
| GB250         | 01/01/2027   | 999999         |

## Candidate Details

| Family Name | First Name(s) | Candidate ID |
| :---------- | :------------ | :----------- |
| CHENG       | MIN           | 123456789    |

| Date of Birth | Sex | Scheme Code      |
| :------------ | :-- | :--------------- |
| 01/01/2000    | F   | Private Candidate |

| Country or Region of Origin | Country of Nationality | First Language |
| :-------------------------- | :--------------------- | :------------- |
|                             | ALBANIA                | ARABIC         |

## Test Results

| Listening | Reading | Writing | Speaking | Overall Band Score | CEFR Level |
| :-------- | :------ | :------ | :------- | :----------------- | :--------- |
| 9.0       | 9.0     | 9.0     | 9.0      | 9.0                | C2         |

## Administrator Comments

| Centre Stamp | Validation Stamp |
| :----------- | :--------------- |
|              |                  |

Administrator's
Signature

| Issue Date   | Test Report Form Number |
| :----------- | :---------------------- |
| 02/01/2027   | 123456789012345678      |

BRITISH
COUNCIL
idp
CAMBRIDGE
English

IELTS is jointly owned by the British Council, IDP IELTS, and Cambridge University Press and Assessment.`;

const TOEIC_TABLE_MARKDOWN = `TOEIC Listening & Reading

This is to certify that
NGUYEN VAN A

| Listening | Reading | Total |
| :-------- | :------ | :---- |
| 435       | 450     | 885   |

Date: 27-February-2026`;

describe('extractCertificateOcr', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-03T12:00:00Z'));
  });

  afterAll(() => jest.useRealTimers());

  describe('IELTS Academic Test Report Form in markdown tables', () => {
    let data: ReturnType<typeof extractCertificateOcr>;

    beforeAll(() => {
      data = extractCertificateOcr(IELTS_TRF_MARKDOWN);
    });

    it('detects the document type and test type', () => {
      expect(data.document_type).toBe('IELTS_TRF');
      expect(data.test_type?.value).toBe('ACADEMIC');
      expect(data.issuing_organization?.value).toBe('British Council');
      expect(
        certificateDisplayNameFromOcr(data, 'report.pdf'),
      ).toBe('IELTS Academic — Test Report Form');
    });

    it('reads the candidate name from the Family/First Name columns', () => {
      expect(data.candidate_name?.value).toBe('CHENG MIN');
    });

    it('reads the Test Report Form number, not the Candidate ID', () => {
      expect(data.test_report_form_number?.value).toBe('123456789012345678');
    });

    it('reads both dates', () => {
      expect(data.test_date?.value).toBe('2027-01-01');
      expect(data.date_of_birth?.value).toBe('2000-01-01');
    });

    it('reads all four band scores plus the overall band', () => {
      expect(data.scores).toEqual({
        listening: 9,
        reading: 9,
        writing: 9,
        speaking: 9,
        overall: 9,
      });
    });

    it('reads the CEFR level printed on the form', () => {
      expect(data.cefr_level).toBe('C2');
    });

    it('flags a future test date without silently replacing it', () => {
      expect(data.extraction_warnings).toContain('INVALID_DATE');
    });

    it('never derives CEFR from the score when the form does not print it', () => {
      const withoutCefr = extractCertificateOcr(
        IELTS_TRF_MARKDOWN.replace(/\bC2\b/, ''),
      );
      expect(withoutCefr.cefr_level).toBeNull();
      expect(withoutCefr.scores.overall).toBe(9);
    });
  });

  describe('TOEIC score report in markdown tables', () => {
    let data: ReturnType<typeof extractCertificateOcr>;

    beforeAll(() => {
      data = extractCertificateOcr(TOEIC_TABLE_MARKDOWN);
    });

    it('keeps TOEIC detection working through the flattening', () => {
      expect(data.document_type).toBe('TOEIC');
      expect(data.candidate_name?.value).toBe('NGUYEN VAN A');
      expect(data.scores).toEqual({
        listening: 435,
        reading: 450,
        writing: null,
        speaking: null,
        overall: 885,
      });
      expect(data.test_date?.value).toBe('2026-02-27');
      expect(data.extraction_warnings).toEqual([]);
      expect(
        certificateDisplayNameFromOcr(data, 'score.pdf'),
      ).toBe('TOEIC Listening & Reading — Score Report');
    });
  });

  it('rejects a malformed date instead of guessing', () => {
    const data = extractCertificateOcr(
      'IELTS Test Report Form\nTest Date: 32/13/2026',
    );
    expect(data.test_date).toBeNull();
  });

  it('leaves plain text untouched', () => {
    const plain =
      'IELTS Test Report Form\nTest Report Form Number: ABC123456\nOverall Band: 7.5';
    const data = extractCertificateOcr(plain);
    expect(data.test_report_form_number?.value).toBe('ABC123456');
    expect(data.scores.overall).toBe(7.5);
  });

  it('handles empty input', () => {
    const data = extractCertificateOcr(null);
    expect(data.document_type).toBe('UNKNOWN');
    expect(data.scores.overall).toBeNull();
    expect(data.extraction_warnings).toContain('MISSING_OVERALL');
  });
});
