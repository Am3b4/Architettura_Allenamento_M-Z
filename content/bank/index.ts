import { E1_BANK } from './e1';
import { E2_BANK } from './e2';
import { E2_MSI_BANK } from './e2-msi';
import type { BankExercise } from './types';

/** Banca curata (docs/CONTENUTI.md): un file per area, riuniti qui. */
export const BANK: BankExercise[] = [...E1_BANK, ...E2_BANK, ...E2_MSI_BANK];

export type { BankExercise } from './types';
