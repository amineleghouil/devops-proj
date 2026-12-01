const { isAllowedTarget, id } = require('../../scripts/seedPresentation');

test('restricts presentation seeding to the intended database and requires explicit opt-in for SRV', () => {
  expect(isAllowedTarget('mongodb://mongodb:27017/gestion_rh', undefined)).toBe(true);
  expect(isAllowedTarget('mongodb+srv://example.mongodb.net/gestion_rh', undefined)).toBe(false);
  expect(isAllowedTarget('mongodb+srv://example.mongodb.net/gestion_rh', 'true')).toBe(true);
  expect(isAllowedTarget('mongodb+srv://example.mongodb.net/other', 'true')).toBe(false);
  expect(isAllowedTarget('mongodb://remote.example/gestion_rh', 'true')).toBe(false);
  expect(isAllowedTarget('not a URI', 'true')).toBe(false);
});

test('uses stable identifiers for repeatable demo records', () => {
  expect(String(id('employee:demo@example.test'))).toBe(String(id('employee:demo@example.test')));
  expect(String(id('employee:demo@example.test'))).not.toBe(String(id('user:demo@example.test')));
});
