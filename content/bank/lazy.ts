import { E1_ENTRIES } from './e1';
import { E2_ENTRIES } from './e2';
import { E2_MSI_ENTRIES } from './e2-msi';
import type { BankEntry, BankExercise, BankMeta } from './types';

export const BANK_ENTRIES: BankEntry[] = [...E1_ENTRIES, ...E2_ENTRIES, ...E2_MSI_ENTRIES];

const BY_ID = new Map(BANK_ENTRIES.map((e) => [e.id, e]));

export function getBankMeta(id: string): BankMeta | undefined {
  return BY_ID.get(id);
}

export function getBankExercise(id: string): BankExercise | undefined {
  return BY_ID.get(id)?.get();
}

export type { BankEntry, BankExercise, BankMeta } from './types';
