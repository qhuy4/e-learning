import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { AppException } from '@/common/exception/app.exception';
import { Request, Response } from 'express';
import { ERROR_MESSAGES } from '@/common/constants/error.message';
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();

    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // 401 là kết quả bình thường khi access token hết hạn: client sẽ tự gọi
    // /auth/refresh rồi thử lại request. Không ghi log mức ERROR cho những
    // trường hợp này để tránh spam log mỗi khi token hết hạn.
    const isExpectedAuthFailure =
      (exception instanceof AppException &&
        exception.code === ErrorCode.UNAUTHORIZED) ||
      (exception instanceof HttpException &&
        exception.getStatus() === HttpStatus.UNAUTHORIZED);

    const isExpectedInvalidPassword =
      exception instanceof AppException &&
      [
        ErrorCode.INVALID_PASSWORD,
        ErrorCode.EMAIL_VERIFICATION_REQUIRED,
        ErrorCode.ACCOUNT_BLOCKED,
      ].includes(exception.code);

    if (isExpectedAuthFailure || isExpectedInvalidPassword) {
      // Wrong credentials / expired token are expected client-side outcomes.
      // The API still returns its normal error response, but we avoid
      // polluting server logs with errors the client handles itself.
    } else if (exception instanceof Error) {
      this.logger.error(`${request.method} ${request.url}`, exception.stack);
    } else {
      this.logger.error(
        `${request.method} ${request.url}`,
        JSON.stringify(exception),
      );
    }

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ErrorCode | string = ErrorCode.INTERNAL_SERVER_ERROR;
    let message = ERROR_MESSAGES[ErrorCode.INTERNAL_SERVER_ERROR];
    let details: unknown = null;

    if (exception instanceof AppException) {
      status = exception.statusCode;
      code = exception.code;
      message = exception.message;
      details = exception.details ?? null;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();

      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const responseBody = exceptionResponse as {
          message?: string | string[];
        };

        if (Array.isArray(responseBody.message)) {
          message = 'Validation failed';
          details = responseBody.message;
        } else {
          message = responseBody.message ?? 'Request failed';
        }
      }

      code = this.getHttpErrorCode(status);
    }

    response.status(status).json({
      success: false,
      data: null,
      error: {
        code,
        message,
        details,
      },
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private getHttpErrorCode(status: HttpStatus): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';

      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';

      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';

      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';

      case HttpStatus.CONFLICT:
        return 'CONFLICT';

      case HttpStatus.GATEWAY_TIMEOUT:
        return 'GATEWAY_TIMEOUT';

      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }
}
