import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UsePipes,
} from '@nestjs/common';
import { QuotesService } from './quotes.service';
import { CreateQuoteDto } from './dto/create-quote.dto';
import { QuoteResponseDto } from './dto/quote-response.dto';

/**
 * Minimal structural type for the Express-compatible Response so the
 * controller can set the status code with `@Res({ passthrough: true })`
 * without coupling to a specific platform's type declarations.
 */
interface ResponseWithStatus {
  status(code: number): unknown;
}

/**
 * QuotesController — exposes the `POST /quotes` endpoint.
 *
 * Validation is enforced via class-validator on the request body (spec: empty
 * fields return HTTP 400 with validation errors).
 *
 * Status codes (task 3.5):
 *  - 201 Created for a full quote (ML prediction available).
 *  - 200 OK for a degraded quote (ML down → tariff/eta null, distance kept).
 *  - 400 for geocoding failures, 504 for OSRM timeout, 503 for OSRM
 *    rate-limit/unavailable — these are thrown by the service and mapped by
 *    Nest's exception layer.
 */
@Controller('quotes')
@UsePipes()
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Post()
  @HttpCode(201)
  async create(
    @Body() createQuoteDto: CreateQuoteDto,
    @Res({ passthrough: true }) res: ResponseWithStatus,
  ): Promise<QuoteResponseDto> {
    const { response, degraded } = await this.quotesService.create(createQuoteDto);
    if (degraded) {
      res.status(HttpStatus.OK);
    }
    return response;
  }
}