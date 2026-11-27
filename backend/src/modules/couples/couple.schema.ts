import { z } from 'zod';

export const acceptInviteSchema = z.object({
  code: z
    .string()
    .min(6, 'Invalid invite code')
    .max(12, 'Invalid invite code')
    .toUpperCase()
    .trim(),
});

export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
