import {test} from 'node:test';
import assert from 'node:assert';
import {GeoDb} from '../dist/geodb.js';
import {munge} from '../dist/munge.js';
import {getUsaTzid} from '../dist/usaTzid.js';

test('geonameCityDescr', () => {
  assert.strictEqual(GeoDb.geonameCityDescr('Providence', 'Rhode Island', 'United States'), 'Providence, Rhode Island, USA');
  assert.strictEqual(GeoDb.geonameCityDescr('London', 'England', 'United Kingdom'), 'London, England, UK');
  assert.strictEqual(GeoDb.geonameCityDescr('Tel Aviv', 'Central District', 'Israel'), 'Tel Aviv, Israel');
  assert.strictEqual(GeoDb.geonameCityDescr('Montréal', 'Quebec', 'Canada'), 'Montréal, Quebec, Canada');
  assert.strictEqual(GeoDb.geonameCityDescr('Panamá', 'Panama', 'Panama'), 'Panamá, Panama');
  assert.strictEqual(GeoDb.geonameCityDescr('São Paulo', 'Sao Paulo', 'Brazil'), 'São Paulo, Brazil');
});

test('munge', () => {
  const expected = {
    'Tel Aviv': 'telaviv',
    'Tel+Aviv': 'telaviv',
    'TelAviv': 'telaviv',
    'Tel-Aviv': 'tel-aviv',
    'US-Las Vegas-NV': 'us-lasvegas-nv',
    'CR-San José': 'cr-sanjosé',
    'Ra\'anana': 'raanana',
    'Petaẖ Tiqwa': 'petaẖtiqwa',
  };
  for (const [key, val] of Object.entries(expected)) {
    assert.strictEqual(munge(key), val, `munge(${key}) should be ${val}`);
  }
});

test('getUsaTzid', () => {
  assert.strictEqual(getUsaTzid('RI', 5, 'Y'), 'America/New_York');
  assert.strictEqual(getUsaTzid('CA', 8, 'Y'), 'America/Los_Angeles');
  assert.strictEqual(getUsaTzid('AZ', 7, 'Y'), 'America/Denver');
  assert.strictEqual(getUsaTzid('AZ', 7, 'N'), 'America/Phoenix');
  assert.strictEqual(getUsaTzid('AK', 10, 'Y'), 'America/Adak');
  assert.strictEqual(getUsaTzid('HI', 10, 'N'), 'Pacific/Honolulu');
});
