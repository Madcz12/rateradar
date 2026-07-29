import { Body, Controller, HttpCode, Post, UsePipes } from '@nestjs/common';
import { QuotesService } from './quotes.service';
import { CreateQuoteDto } from './dto/create-quote.dto';
import { QuoteResponseDto } from './dto/quote-response.dto';

/**
 * QuotesController — exposes the `POST /quotes` endpoint.
 *
 * Validation is enforced via class-validator on the request body
 * (spec: empty fields return HTTP 400 with validation errors).
 *
 * Returned status code is 201 (Created) for a successful quote. The
 * degraded-response scenario (ML down) lands in PR2 — at which point a
 * successful-yet-partial quote will return 200 while full quotes keep 201.
 */
@Controller('quotes')
@UsePipes()
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Post()
  @HttpCode(201)
  async create(@Body() createQuoteDto: CreateQuoteDto): Promise<QuoteResponseDto> {
    return this.quotesService.create(createQuoteDto);
  }
}