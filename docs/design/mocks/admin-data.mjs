import { readJson, readLocal, writeLocal } from './common.mjs';

export async function loadAdminCatalog() {
  const saved = readLocal('admin-catalog', null);
  if (saved) return saved;
  const catalog = await readJson('./data/catalog.json');
  return {
    ...catalog,
    imports: [{ label: 'Catalog inițial', years: catalog.years, records: catalog.offerings.length, warnings: [] }],
    mappings: []
  };
}

export function saveAdminCatalog(catalog) {
  if (!writeLocal('admin-catalog', catalog)) {
    throw new Error('Modificările nu pot fi salvate în acest browser.');
  }
}
