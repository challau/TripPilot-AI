import { z } from 'zod';

const answer = z.object({ reply: z.string().trim().min(1).max(4000) });

export function parseResponse(content) {
  return answer.parse(JSON.parse(content)).reply;
}
