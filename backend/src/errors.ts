import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { errorText, type ApiErrorCode, type ApiErrorParams } from "shared";

/** An error response. `app.onError` sends its code and parameters along with the English text. */
export class ApiError extends HTTPException {
  constructor(
    status: ContentfulStatusCode,
    readonly code: ApiErrorCode,
    readonly params: ApiErrorParams = {}
  ) {
    super(status, { message: errorText(code, params) });
  }
}
