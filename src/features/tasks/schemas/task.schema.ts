import { z } from 'zod';
import { isValidIsoDate } from '@/lib/time/zoned-date';
import { MANUAL_TASK_STATUSES } from '@/features/tasks/types/task.types';

export const taskInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a task name.').max(80, 'Keep the name under 80 characters.'),
  summary: z.string().trim().max(120, 'Keep the summary under 120 characters.'),
  description: z.string().trim().max(1000, 'Keep the description under 1000 characters.'),
  notes: z.string().trim().max(1000, 'Keep the notes under 1000 characters.'),
  deadline: z.string().trim().refine((value) => value === '' || isValidIsoDate(value), 'Enter a valid date.'),
  status: z.enum(MANUAL_TASK_STATUSES),
});

export type TaskFormValues = z.infer<typeof taskInputSchema>;
