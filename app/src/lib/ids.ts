import { customAlphabet } from "nanoid";

/** Lowercase letters and digits only, so ids are safe in file names, URLs and command lines. */
export const newId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 14);
export const sceneId = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 8);
/** Invite codes people type: no 0/o, 1/l/i. */
export const inviteCode = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 8);
