# PB PDF Import Debug Log

## Problem

A 26-page bank statement upload completed, but the PB table did not show the transactions from the full statement. The user also reported being unable to sign in through the integrated browser, despite being able to sign in through Chrome.

## Findings from the inspected logs

- The import endpoint returned HTTP 200, so the upload and API request completed.
- The local OCR service was healthy at `http://127.0.0.1:8000/health`; RapidOCR and Tesseract were available. The inspected OCR requests had no processing errors.
- The result URL shared for the failed upload returned 26 pages. Its processing metadata was `engine=native`, `method=native_text`; it did not use RapidOCR or Tesseract for this PDF.
- None of the 26 returned pages had bounding boxes on any text block. The response did include ordered text blocks and page text with line breaks, but positional column mapping was not available.
- The page text contains 364 day/month-name/year date-pattern matches across the document; some can be statement/header dates rather than transactions. The parser previously recognized only numeric dates, so transaction lines using month names could not be parsed and the old page-level diagnostics undercounted these candidates.
- The safe application import summary showed one mapped row total, zero new rows, one skipped duplicate, and dated but unmapped content on pages 3 and 16.
- The single mapped row was skipped because it matched an existing entry. This was a partial parsing result, not a failed upload.
- A page's date-candidate count can include statement-period or other non-transaction dates, so an unmapped-date warning is a review signal rather than proof that every listed date is a transaction.
- A screenshot taken after the column-layout change still showed the warning for pages 3 and 16, zero rows imported, one repeated row skipped, and one displayed entry. The actual OCR result explains why the synthetic continuation-page change alone could not fix this PDF: its blocks had no coordinates to inherit.
- A PDF.js `standardFontDataUrl` warning and a missing-favicon browser error were also observed. Neither stopped OCR from running; the inspected evidence did not connect either warning to the missing transaction rows.
- The login investigation found a rejected local development origin and a client-side navigation/Server Action interaction that could make a successful sign-in appear to fail. Earlier development logging also risked exposing Server Action arguments. No credentials or statement contents are included here.

## Root cause

The parser only accepted numeric date formats, but this statement's text uses dates written with month names. Transaction lines failed the parser's initial date match and were discarded before amount mapping. Also, although the local service is called an OCR service, this PDF was processed through its `native_text` path and returned no bounding boxes; position-based column mapping was not available.

The duplicate check behaved as designed: it prevented the one mapped transaction from being inserted a second time. Date-only text is not sufficient evidence of a transaction, so the parser also needs to avoid turning statement dates or other isolated dates into empty entries.

## Fixes tried

1. Inspected the browser and application/OCR logs to distinguish an upload failure from a parsing issue; checked OCR health and engine availability.
2. Added OCR fallback for pages where native PDF text extraction is incomplete, rather than relying only on whether the entire document produced zero native rows.
3. Compared page-level OCR and native results, retained the more complete mapped rows, and surfaced pages with dates that could not be mapped as a PB-specific warning.
4. Tightened row validation so a date without a transaction amount does not become a transaction.
5. Updated local development-origin handling and login navigation/error reporting. Development logging was configured to suppress Server Action arguments, and login handling was changed to avoid retaining credential-like query parameters.
6. Added safe per-page import diagnostics containing page numbers and counts only; they do not log statement text, account details, or credentials.
7. Since backend logs are not available to the user, the import response and PB warning now include per-page date-match, mapped-row, OCR-row, and header/layout-column counts without exposing statement contents.
8. Inspected the shared local OCR result URL without printing statement text. This revealed month-name transaction dates and a native-text result with no bounding boxes.
9. Added month-name date parsing (abbreviated and full English month names) and applied the same format to date-candidate counting, with a regression test for transaction mapping.

## Verification and remaining check

- Added a regression test with a header on the first OCR page and two headerless continuation-page transactions. The test verifies that the inherited column layout maps both continuation rows.
- Added a focused parser test for a transaction dated with an abbreviated month name and for counting month-name dates.
- Focused PB parser/service tests passed: 10 tests.
- Full test suite passed: 25 tests across 8 files.
- `pnpm lint` and `pnpm typecheck` passed.
- The actual OCR result now identifies a parser gap, but the PDF has not yet been re-imported after adding month-name date support; its recovered row count is not yet verified.
- The PB warning includes safe per-page date-match, mapped-row, OCR-row, and header/layout-column counts, so the next import can be reviewed without backend terminal access.
- If a password appeared in a URL or development log, rotate it as a precaution.

## Final solution

The PDF parser now recognizes numeric dates and day/month-name/year dates, and uses the same patterns when deciding whether a page contains dates that need OCR review. Parsed transactions remain normalized into one entry object per row in WellNest; the OCR service can retain its full reusable response. The actual PDF still needs one re-import to verify the mapped row count. If further field mapping is needed, the service should expose positional OCR boxes (or an explicit forced-OCR option); neither was present in the shared result.
