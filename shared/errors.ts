/**
 * Every error the API can answer with. A response carries the `code`, which the frontend translates,
 * and `error`, the English text below, for anything else that calls the API.
 */
export const API_ERRORS = {
  authentication_required: "Authentication required",
  invalid_refresh_token: "Invalid or expired refresh token",
  invalid_access_token: "Invalid or expired access token",
  organizer_required: "Organizer role required",
  admin_required: "Admin role required",
  participant_required: "Participant role required",
  space_not_found: "Space not found",
  space_not_owned: "You do not own this space",
  not_space_participant: "You are not a participant of this space",
  template_not_found: "Template not found",
  template_not_owned: "You do not own this template",
  template_invalid: "This challenge's template has an invalid configuration",
  template_in_use: "Template is used by {count} challenge(s) and cannot be deleted",
  challenge_not_found: "Challenge not found",
  challenge_not_started: "This challenge has not started yet",
  challenge_finished: "This challenge has finished",
  challenge_has_results: "The template cannot be changed once results have been submitted",
  period_invalid: "A challenge has to end after it starts",
  result_not_found: "Challenge result not found",
  result_template_changed: "The template has changed since this result was submitted, so it cannot be edited",
  result_update_not_own: "You can only update your own results",
  result_delete_not_own: "You can only delete your own results",
  sort_needs_exercise: "Sorting by exercise needs the key of one of its exercises",
  participant_not_found: "Participant not found",
  participant_name_taken: "Participant with this name already exists in the space",
  user_not_found: "User not found",
  email_taken: "Email is already registered",
  invalid_credentials: "Invalid email or password",
  unknown_exercise: 'Unknown exercise "{key}" for this challenge\'s template',
  exercise_required: 'Exercise "{name}" is required',
  exercise_negative: 'Exercise "{name}" must be a non-negative number',
  already_exists: "Resource already exists",
  referenced: "Resource is referenced by other records",
  internal: "Internal server error",
} as const;

export type ApiErrorCode = keyof typeof API_ERRORS;

/** The values that fill the `{…}` gaps in an error's text. */
export type ApiErrorParams = Record<string, string | number>;

export const errorText = (code: ApiErrorCode, params: ApiErrorParams = {}) =>
  API_ERRORS[code].replace(/\{(\w+)\}/g, (gap, key) => String(params[key] ?? gap));

/** A rule from this package that was broken, for the caller to report in its own way. */
export class RuleError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly params: ApiErrorParams = {}
  ) {
    super(errorText(code, params));
  }
}
