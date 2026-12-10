import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/currency.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 },
}).outputText;
const currency = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('PYG prices use major units and legacy USD values retain cents semantics', () => {
  assert.equal(currency.resolveGuidePrice(150000, 15000, 'PYG'), 150000);
  assert.equal(currency.resolveGuidePrice(null, 990, 'USD'), 9.9);
});

test('ambiguous legacy non-USD prices are not converted', () => {
  assert.equal(currency.resolveGuidePrice(null, 15000, 'PYG'), null);
  assert.equal(currency.resolveGuidePrice(null, 15000, 'EUR'), null);
});

test('currency formatting follows the currency minor-unit rules', () => {
  assert.match(currency.formatCurrencyAmount(1234.56, 'USD'), /1\.234,56/);
  assert.doesNotMatch(currency.formatCurrencyAmount(1234, 'PYG'), /[,\.]00/);
});
