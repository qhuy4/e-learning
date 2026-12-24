import {
  InstructorApplicationsService,
  lockScannedCertificateFields,
  validateReviewedCertificateOcr,
} from './instructor-applications.service';
import { extractCertificateOcr } from '../../domain/utils/extract-certificate-ocr';
import { QueryFailedError } from 'typeorm';

it('returns a readable conflict when two approvals compete for the same email', async () => {
  const failure = new QueryFailedError('INSERT INTO users', [], Object.assign(new Error('unique violation'), {
    code: '23505', constraint: 'users_email_unique',
  }));
  const service = Object.assign(Object.create(InstructorApplicationsService.prototype), {
    dataSource: { transaction: jest.fn().mockRejectedValue(failure) },
  }) as InstructorApplicationsService;

  await expect(service.approve(18, 1, {})).rejects.toMatchObject({
    code: 'INSTRUCTOR_APPLICATION_EMAIL_CONFLICT',
    statusCode: 409,
    message: expect.stringContaining('Email của hồ sơ đã được sử dụng'),
  });
});

it('preserves scanned fields and accepts manual values for missing fields', () => {
  const scanned = extractCertificateOcr('IELTS Test Report Form\nTest Date: 26 Nov 2022\nOverall: 7');
  const submission = { documentType: 'IELTS_TRF' as const, candidateName: 'Example Candidate' };
  expect(lockScannedCertificateFields(submission, scanned)).toMatchObject({
    candidateName: 'Example Candidate', testDate: '2022-11-26', overall: 7,
  });
  expect(() => lockScannedCertificateFields({ ...submission, testDate: '2022-11-30' }, scanned)).toThrow();
  expect(() => lockScannedCertificateFields({ ...submission, overall: 8 }, scanned)).toThrow();
});

describe('InstructorApplicationsService multi-certificate OCR', () => {
  it('runs OCR sequentially when multiple certificates are submitted', async () => {
    let finishFirstOcr!: (value: { rawText: string }) => void;
    const firstOcr = new Promise<{ rawText: string }>((resolve) => {
      finishFirstOcr = resolve;
    });
    const transactionError = new Error('stop after OCR');
    const parse = jest
      .fn()
      .mockImplementationOnce(() => firstOcr)
      .mockResolvedValueOnce({ rawText: 'TOEIC 885' });

    const service = new InstructorApplicationsService(
      { transaction: jest.fn().mockRejectedValue(transactionError) } as never,
      {} as never,
      {} as never,
      {
        resolve: jest.fn().mockResolvedValue({ applicationId: 7 }),
      } as never,
      {} as never,
      { upload: jest.fn().mockResolvedValue(undefined) } as never,
      { parse } as never,
      {} as never,
      {} as never,
      {} as never,
      { publish: jest.fn() } as never,
    );

    const file = (name: string): Express.Multer.File =>
      ({
        fieldname: 'files',
        originalname: name,
        encoding: '7bit',
        mimetype: 'image/webp',
        size: 3,
        buffer: Buffer.from('webp'),
      }) as Express.Multer.File;

    const submission = service.submitByToken({ token: 'token' } as never, [
      file('ielts.webp'),
      file('toeic.webp'),
    ]);

    await new Promise((resolve) => setImmediate(resolve));
    expect(parse).toHaveBeenCalledTimes(1);
    expect(parse).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ originalname: 'ielts.webp' }),
    );

    finishFirstOcr({ rawText: 'IELTS 9.0' });

    await expect(submission).rejects.toBe(transactionError);
    expect(parse).toHaveBeenCalledTimes(2);
    expect(parse).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ originalname: 'toeic.webp' }),
    );
  });

  it('rejects incomplete IELTS data before certificate approval', () => {
    expect(() =>
      validateReviewedCertificateOcr({
        documentType: 'IELTS_TRF',
        overall: 9,
        listening: 9,
        reading: 9,
      }),
    ).toThrow('Dữ liệu không hợp lệ');
  });

  it('accepts complete TOEIC data within its score ranges', () => {
    expect(() =>
      validateReviewedCertificateOcr({
        documentType: 'TOEIC',
        overall: 885,
        listening: 435,
        reading: 450,
      }),
    ).not.toThrow();
  });
});
