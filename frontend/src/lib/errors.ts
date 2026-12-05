import type { ApiErrorCode, ApiErrorParams } from "shared";

import { m } from "$lib/paraglide/messages";

// A complete `Record`, so a code added to `shared/errors.ts` without a translation is a type error.
const BY_CODE: Record<ApiErrorCode, (params: any) => string> = {
  authentication_required: m.error_authentication_required,
  invalid_refresh_token: m.error_invalid_refresh_token,
  invalid_access_token: m.error_invalid_access_token,
  organizer_required: m.error_organizer_required,
  admin_required: m.error_admin_required,
  participant_required: m.error_participant_required,
  space_not_found: m.error_space_not_found,
  space_not_owned: m.error_space_not_owned,
  not_space_participant: m.error_not_space_participant,
  template_not_found: m.error_template_not_found,
  template_not_owned: m.error_template_not_owned,
  template_invalid: m.error_template_invalid,
  template_in_use: m.error_template_in_use,
  challenge_not_found: m.error_challenge_not_found,
  challenge_not_started: m.error_challenge_not_started,
  challenge_finished: m.error_challenge_finished,
  challenge_has_results: m.error_challenge_has_results,
  period_invalid: m.error_period_invalid,
  result_not_found: m.error_result_not_found,
  result_template_changed: m.error_result_template_changed,
  result_update_not_own: m.error_result_update_not_own,
  result_delete_not_own: m.error_result_delete_not_own,
  sort_needs_exercise: m.error_sort_needs_exercise,
  participant_not_found: m.error_participant_not_found,
  participant_name_taken: m.error_participant_name_taken,
  user_not_found: m.error_user_not_found,
  email_taken: m.error_email_taken,
  invalid_credentials: m.error_invalid_credentials,
  unknown_exercise: m.error_unknown_exercise,
  exercise_required: m.error_exercise_required,
  exercise_negative: m.error_exercise_negative,
  already_exists: m.error_already_exists,
  referenced: m.error_referenced,
  internal: m.error_internal,
};

const BY_STATUS: Record<number, () => string> = {
  400: m.error_status_400,
  401: m.error_status_401,
  403: m.error_status_403,
  404: m.error_status_404,
  409: m.error_status_409,
};

/** An error response from the API, with a message already in the reader's language. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode | undefined,
    params: ApiErrorParams = {}
  ) {
    const translate = code && BY_CODE[code];
    super(translate ? translate(params) : (BY_STATUS[status] ?? m.error_internal)());
  }
}

/**
 * What to tell the user about a failure. Anything other than an API response carries a message
 * written for developers, so `fallback` is shown instead of it.
 */
export const describeError = (error: unknown, fallback: string = m.error_internal()) => {
  if (error instanceof RequestError) return error.message;
  // What `fetch` throws when the server cannot be reached.
  if (error instanceof TypeError) return m.error_network();
  return fallback;
};
