import { customAlphabet } from "nanoid";

/**
 * Letters and digits, without the ones that read alike (0/O/o, 1/I/l/i), for codes in links that
 * people may read out or type. Case matters, so a code must be copied exactly.
 */
const alphabet = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";

export const SPACE_SHORT_ID_LENGTH = 12;
export const CHALLENGE_SHORT_ID_LENGTH = 6;

export const newSpaceShortId = customAlphabet(alphabet, SPACE_SHORT_ID_LENGTH);
export const newChallengeShortId = customAlphabet(alphabet, CHALLENGE_SHORT_ID_LENGTH);
