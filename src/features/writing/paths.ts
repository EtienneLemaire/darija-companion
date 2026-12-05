// Écriture URLs, in one place.
export const WRITING = '/pratiquer/ecriture';
export const letterPath = (id: string) => `${WRITING}/lettre/${id}`;
export const exercisePath = (id: string) => `${WRITING}/exercice?lettre=${id}`;
export const reviewPath = `${WRITING}/exercice?revision`;
export const dictationPath = (steps: readonly number[]) => `${WRITING}/exercice?dictee=${steps.join(',')}`;
export const recognizePath = (step: number) => `${WRITING}/points?etape=${step}`;
export const wordsPath = (step: number) => `${WRITING}/mots?etape=${step}`;
export const LANDMARKS = `${WRITING}/reperes`;
export const PLACEMENT = `${WRITING}/faire-le-point`;
