import { randomUUID } from 'node:crypto';
import type { PlaceholderStore } from '@/lib/placeholder/store';
import { addDaysToIsoDate, startOfMonthIsoDate, todayInTimeZone } from '@/lib/time/zoned-date';

/**
 * Sample records for the placeholder demo account. Dates are relative to today
 * so the overdue and upcoming states are always visible. Amounts are in paise.
 */
export function seedDemoRecords(store: PlaceholderStore, userId: string, timeZone: string, now: Date): void {
  const today = todayInTimeZone(timeZone, now);
  const monthStart = startOfMonthIsoDate(today);
  const ago = (days: number) => addDaysToIsoDate(today, -days);
  const ahead = (days: number) => addDaysToIsoDate(today, days);
  const stamp = { createdAt: now, updatedAt: now };

  const hdfcId = randomUUID();
  const sliceId = randomUUID();
  const cashId = randomUUID();

  store.accounts.push(
    { id: hdfcId, userId, name: 'HDFC Savings', kind: 'bank', openingBalancePaise: 8_500_000, ...stamp },
    { id: sliceId, userId, name: 'Slice', kind: 'wallet', openingBalancePaise: 1_240_000, ...stamp },
    { id: cashId, userId, name: 'Wallet cash', kind: 'cash', openingBalancePaise: 300_000, ...stamp },
  );

  const transaction = (
    fields: Omit<
      import('@/features/finance/types/finance.types').TransactionRecord,
      'id' | 'userId' | 'createdAt' | 'updatedAt'
    >,
  ) => ({ id: randomUUID(), userId, ...fields, ...stamp });

  store.transactions.push(
    transaction({ type: 'income', amountPaise: 6_500_000, occurredOn: monthStart, category: 'Salary', accountId: hdfcId, destinationAccountId: null, paymentMethod: 'bank-transfer', description: 'Monthly salary' }),
    transaction({ type: 'expense', amountPaise: 1_800_000, occurredOn: monthStart, category: 'Housing', accountId: hdfcId, destinationAccountId: null, paymentMethod: 'bank-transfer', description: 'Rent' }),
    transaction({ type: 'transfer', amountPaise: 1_000_000, occurredOn: ago(4), category: 'Transfer', accountId: hdfcId, destinationAccountId: sliceId, paymentMethod: 'upi', description: 'Top up Slice' }),
    transaction({ type: 'expense', amountPaise: 425_050, occurredOn: ago(3), category: 'Food', accountId: sliceId, destinationAccountId: null, paymentMethod: 'upi', description: 'Groceries' }),
    transaction({ type: 'expense', amountPaise: 64_000, occurredOn: ago(2), category: 'Food', accountId: sliceId, destinationAccountId: null, paymentMethod: 'upi', description: 'Food delivery' }),
    transaction({ type: 'expense', amountPaise: 180_000, occurredOn: ago(2), category: 'Transport', accountId: cashId, destinationAccountId: null, paymentMethod: 'cash', description: 'Petrol' }),
    transaction({ type: 'expense', amountPaise: 145_075, occurredOn: ago(1), category: 'Utilities', accountId: hdfcId, destinationAccountId: null, paymentMethod: 'upi', description: 'Electricity bill' }),
    transaction({ type: 'expense', amountPaise: 64_900, occurredOn: ago(1), category: 'Entertainment', accountId: sliceId, destinationAccountId: null, paymentMethod: 'card', description: 'Streaming subscription' }),
    transaction({ type: 'income', amountPaise: 1_200_000, occurredOn: ago(32), category: 'Freelance', accountId: hdfcId, destinationAccountId: null, paymentMethod: 'bank-transfer', description: 'Design project' }),
  );

  const goalTargetDate = (days: number) => ahead(days);
  store.goals.push(
    { id: randomUUID(), userId, name: 'Emergency fund', targetPaise: 30_000_000, allocatedPaise: 12_000_000, targetDate: goalTargetDate(365), ...stamp },
    { id: randomUUID(), userId, name: 'Goa trip', targetPaise: 6_000_000, allocatedPaise: 1_800_000, targetDate: goalTargetDate(180), ...stamp },
    { id: randomUUID(), userId, name: 'Laptop upgrade', targetPaise: 9_000_000, allocatedPaise: 0, targetDate: null, ...stamp },
  );

  const task = (
    fields: Pick<import('@/features/tasks/types/task.types').TaskRecord, 'name' | 'summary' | 'description' | 'notes' | 'deadline' | 'status'>,
  ) => ({
    id: randomUUID(),
    userId,
    statusSource: 'user' as const,
    statusBeforeDelay: null,
    completedAt: fields.status === 'completed' ? now : null,
    ...fields,
    ...stamp,
  });

  store.tasks.push(
    task({ name: 'Renew passport', summary: 'Submit the renewal form', description: 'Bring the old passport and two photos.', notes: '', deadline: ago(5), status: 'not-started' }),
    task({ name: 'Pay car insurance', summary: 'Renewal quote received', description: '', notes: 'Compare the two quotes before paying.', deadline: ahead(3), status: 'in-progress' }),
    task({ name: 'Book Goa flights', summary: '', description: 'Check fares for the first weekend of next month.', notes: '', deadline: ahead(14), status: 'not-started' }),
    task({ name: 'Submit tax return', summary: 'Waiting on Form 16', description: '', notes: 'Employer sends Form 16 in June.', deadline: ahead(25), status: 'on-hold' }),
    task({ name: 'Set up health insurance', summary: 'Family floater plan', description: '', notes: '', deadline: null, status: 'completed' }),
    task({ name: 'Cancel gym trial', summary: '', description: '', notes: 'No longer needed.', deadline: null, status: 'cancelled' }),
  );

  const clothing = (
    fields: Omit<import('@/features/wardrobe/types/wardrobe.types').ClothingItemRecord, 'id' | 'userId' | 'photoKey' | 'createdAt' | 'updatedAt'>,
  ) => ({ id: randomUUID(), userId, photoKey: null, ...fields, ...stamp });

  const shirtId = randomUUID();
  const chinosId = randomUUID();
  const jeansId = randomUUID();
  const sneakersId = randomUUID();
  const teeId = randomUUID();

  store.clothingItems.push(
    { ...clothing({ name: 'White oxford shirt', category: 'shirt', colour: 'White', brand: 'Uniqlo', size: 'M', occasion: 'work', season: 'all-season' }), id: shirtId },
    { ...clothing({ name: 'Navy chinos', category: 'trousers', colour: 'Navy', brand: 'Zara', size: '32', occasion: 'work', season: 'all-season' }), id: chinosId },
    { ...clothing({ name: 'Indigo denim jeans', category: 'jeans', colour: 'Indigo', brand: "Levi's", size: '32', occasion: 'casual', season: 'all-season' }), id: jeansId },
    { ...clothing({ name: 'White sneakers', category: 'shoes', colour: 'White', brand: 'Adidas', size: '9', occasion: 'casual', season: 'summer' }), id: sneakersId },
    { ...clothing({ name: 'Grey crew tee', category: 't-shirt', colour: 'Grey', brand: '', size: 'M', occasion: 'casual', season: 'summer' }), id: teeId },
  );

  store.outfits.push({
    id: randomUUID(),
    userId,
    name: 'Weekend coffee',
    itemIds: [teeId, jeansId, sneakersId],
    occasion: 'casual',
    favourite: true,
    ...stamp,
  });
}
