import { readLocal, writeLocal } from './common.mjs';
import { byId } from './sample.mjs';

export const demoAddresses = ['Piața Huet 5, Sibiu', 'Str. Turnu Roșu 2, Sibiu', 'Str. Horea 27, Avrig'];
const defaults = { grade: 840, address: demoAddresses[0], choices: ['lazar-mate', 'saguna-filo', 'goga-natura'] };
export const getDraft = () => readLocal('student-draft', defaults);
export const saveDraft = draft => writeLocal('student-draft', draft);
export const getProfile = () => readLocal('student-profile', null);
export const saveProfile = draft => writeLocal('student-profile', draft);
export const getSimulations = () => readLocal('student-simulations', []);
export const saveSimulation = draft => writeLocal('student-simulations',
  [{ grade: draft.grade, choices: [...draft.choices], savedAt: new Date().toISOString() }, ...getSimulations()]);
export const validChoices = choices => choices.filter(id => Object.hasOwn(byId, id));
