import { E1_ENTRIES } from './e1';
import { E2_ENTRIES } from './e2';
import { E2_MSI_ENTRIES } from './e2-msi';
import type { BankExercise } from './types';

export const E1_BANK: BankExercise[] = E1_ENTRIES.map((e) => e.get());
export const E2_BANK: BankExercise[] = E2_ENTRIES.map((e) => e.get());
export const E2_MSI_BANK: BankExercise[] = E2_MSI_ENTRIES.map((e) => e.get());

/** Banca curata (docs/CONTENUTI.md): un file per area, riuniti qui. */
export const BANK: BankExercise[] = [...E1_BANK, ...E2_BANK, ...E2_MSI_BANK];

export type { BankEntry, BankExercise, BankMeta } from './types';
