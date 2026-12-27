import cases from './exceptionScope.cases.json';
import { exceptionScope } from './reads';

it.each(cases.map(c => [c.name, c.record, c.scope] as const))('the scope of a gate exception: %s', (_, record, scope) => {
  expect(exceptionScope(record)).toBe(scope ?? undefined);
});
