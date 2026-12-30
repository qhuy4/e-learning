import {
  Controller,
  BadRequestException,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { GetInstructorCertificatesQuery } from '@/modules/instructors/application/query/get-instructor-certificates.query';
import { GetInstructorCertificateByIdQuery } from '@/modules/instructors/application/query/get-instructor-certificate-by-id.query';
import { CreateInstructorCertificateCommand } from '@/modules/instructors/application/command/create-instructor-certificate.command';
import { DeleteInstructorCertificateCommand } from '@/modules/instructors/application/command/delete-instructor-certificate.command';
import { OCR_MAX_FILE_SIZE, OcrSpaceProvider } from '@/modules/certificates/providers/ocr-space.provider';
import { extractCertificateDetails, extractCertificateOcr } from '@/modules/instructor-applications/domain/utils/extract-certificate-ocr';

const UPLOAD_ROOT = join(process.cwd(), 'uploads', 'instructor-certificates');

function certificateExtension(buffer: Buffer): string | null {
  if (buffer.subarray(0, 3).toString('hex') === 'ffd8ff') return '.jpg';
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return '.png';
  if (buffer.toString('ascii', 0, 5) === '%PDF-') return '.pdf';
  return null;
}

const CERTIFICATE_FILE_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
};

@Controller('instructor/certificates')
@UseGuards(JwtAuthGuard)
export class InstructorCertificateController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
    private readonly ocrSpaceProvider: OcrSpaceProvider,
  ) {}

  @Get()
  findAll(@CurrentUser('id') userId: number) {
    return this.queryBus.execute(new GetInstructorCertificatesQuery(userId));
  }

  @Get(':id')
  findOne(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.queryBus.execute(new GetInstructorCertificateByIdQuery(userId, id));
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.INSTRUCTOR)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: OCR_MAX_FILE_SIZE, fields: 0, files: 1 },
    }),
  )
  async create(
    @CurrentUser('id') userId: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file?.buffer.length) {
      throw new BadRequestException('Vui lòng tải lên tệp chứng chỉ.');
    }
    const extension = certificateExtension(file.buffer);
    if (!extension) {
      throw new BadRequestException('Chỉ chấp nhận tệp JPG, PNG hoặc PDF.');
    }

    const filename = `${randomUUID()}${extension}`;
    const { rawText } = await this.ocrSpaceProvider.parse({
      ...file,
      originalname: filename,
      mimetype: CERTIFICATE_FILE_TYPES[extension],
    });
    const ocr = extractCertificateOcr(rawText);
    const { certificateName, issuer, issuedAt, expiresAt } = extractCertificateDetails(rawText, ocr);
    if (!certificateName) {
      throw new BadRequestException('Không đọc được tên chứng chỉ. Vui lòng tải bản rõ nét có hiển thị tên chứng chỉ.');
    }

    const directory = join(UPLOAD_ROOT, String(userId));
    const storagePath = join(directory, filename);
    await mkdir(directory, { recursive: true });
    await writeFile(storagePath, file.buffer, { flag: 'wx' });

    try {
      return await this.commandBus.execute(
        new CreateInstructorCertificateCommand(
          userId,
          certificateName,
          issuer,
          issuedAt,
          expiresAt,
          `/uploads/instructor-certificates/${userId}/${filename}`,
          { ...ocr, source: 'INSTRUCTOR_UPLOAD' },
        ),
      );
    } catch (error) {
      await unlink(storagePath).catch(() => undefined);
      throw error;
    }
  }

  @Delete(':id')
  delete(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.commandBus.execute(
      new DeleteInstructorCertificateCommand(userId, id),
    );
  }
}
