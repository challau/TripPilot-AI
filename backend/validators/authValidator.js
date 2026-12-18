import { z } from 'zod';

export const email = z.email().max(254).transform((value) => value.toLowerCase());
export const password = z.string().min(8, 'Use at least 8 characters.').refine((value) => Buffer.byteLength(value) <= 72, 'Use at most 72 bytes.');

export const registerInput = z.strictObject({ name: z.string().trim().min(2).max(80), email, password });
export const loginInput = z.strictObject({ email, password });
