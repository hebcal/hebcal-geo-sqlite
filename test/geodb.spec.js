/* eslint-disable max-len */
import {test, before, after} from 'node:test';
import assert from 'node:assert';
import {Location} from '@hebcal/core';
import {GeoDb} from '../dist/geodb.js';
import {buildGeonamesSqlite} from '../dist/build-geonames-sqlite.js';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {DatabaseSync} from 'node:sqlite';
import legacyCities from './legacy.json' with {type: 'json'};
import {makeDummyZipsDb} from './makeDummyZipsDb.js';
import {makeDummyInfoTxt} from './makeDummyInfoTxt.js';
import {munge} from '../dist/munge.js';
import city2geonameid from '../dist/city2geonameid.json.js';

const logger = pino({level: 'error'});

let db;
let testZipsPath;
let testDbPath;
let buildOpts;

before(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hebcal-test-'));
  const {ciPath, c5path, a1path, altNamePath} = makeDummyInfoTxt(logger, tmpDir);
  testZipsPath = makeDummyZipsDb(logger, tmpDir);
  testDbPath = path.join(tmpDir, 'test-geonames.sqlite3');
  logger.info(testDbPath);
  const filenames = {
    dbFilename: testDbPath,
    countryInfotxt: ciPath,
    cities5000txt: c5path,
    citiesPatch: 'cities-patch.txt',
    admin1CodesASCIItxt: a1path,
    ILtxt: '/dev/null',
    ILalternate: altNamePath,
    logger: logger,
  };
  buildOpts = filenames;
  await buildGeonamesSqlite(filenames);
  db = new GeoDb(logger, testZipsPath, testDbPath);
  logger.info('setup: complete');
});

after(() => {
  logger.info('Cleaning up');
  db.close();
  logger.info('Finished');
});

test('legacy', () => {
  const expected = {
    'Be\'er Sheva': 295530,
    'Beer Sheva': 295530,
    'Raanana': 293807,
    'Ra\'anana': 293807,
    'CN-Xian': 1790630,
  };
  for (const [key, val] of Object.entries(expected)) {
    const loc = db.lookupLegacyCity(key);
    assert.strictEqual(loc == null, false);
    assert.strictEqual(typeof loc, 'object');
    assert.strictEqual(loc instanceof Location, true);
    assert.strictEqual(loc.getGeoId(), val);
  }
  assert.strictEqual(db.lookupLegacyCity('*nonexistent*'), null);
});

test('legacy2', () => {
  for (const key of legacyCities) {
    const name = munge(key);
    const geonameid = db.geonamesDb
      .prepare('SELECT geonameid FROM legacy_city WHERE key = ?')
      .get(name)?.geonameid;
    assert.strictEqual(typeof geonameid, 'number', key);
  }
});

test('geoname', () => {
  assert.strictEqual(db.lookupGeoname(0), null);
  assert.strictEqual(db.lookupGeoname('0'), null);
  assert.strictEqual(db.lookupGeoname(1234), null);
  const loc = db.lookupGeoname(4119403);
  assert.strictEqual(loc == null, false);
  assert.strictEqual(typeof loc, 'object');
  assert.strictEqual(loc instanceof Location, true);
  assert.strictEqual(loc.getGeoId(), 4119403);
  assert.strictEqual(loc.getShortName(), 'Little Rock');
  assert.strictEqual(loc.getName(), 'Little Rock, Arkansas, USA');
  const expected = {
    name: 'Little Rock, Arkansas, USA',
    latitude: 34.74648,
    longitude: -92.28959,
    elevation: 105,
    timeZone: 'America/Chicago',
    horizonElevationAtSunrise: 0,
    horizonElevationAtSunset: 0,
    il: false,
    cc: 'US',
    geoid: 4119403,
    geo: 'geoname',
    geonameid: 4119403,
    asciiname: 'Little Rock',
    admin1: 'Arkansas',
    population: 197992,
    stateName: undefined,
    zip: undefined,
  };
  const plainObj = { ...loc};
  assert.deepStrictEqual(plainObj, expected);
});

test('zip', () => {
  assert.strictEqual(db.lookupZip('00000'), null);
  assert.strictEqual(db.lookupZip('00001'), null);
  assert.strictEqual(db.lookupZip('00000'), null);
  const loc = db.lookupZip('02912');
  assert.strictEqual(loc == null, false);
  assert.strictEqual(typeof loc, 'object');
  assert.strictEqual(loc instanceof Location, true);
  assert.strictEqual(loc.getGeoId(), '02912');
  assert.strictEqual(loc.getShortName(), 'Providence');
  assert.strictEqual(loc.getName(), 'Providence, RI 02912');
  const expected = {
    name: 'Providence, RI 02912',
    latitude: 41.826254,
    longitude: -71.402502,
    elevation: 118,
    timeZone: 'America/New_York',
    horizonElevationAtSunrise: 0,
    horizonElevationAtSunset: 0,
    il: false,
    cc: 'US',
    geoid: '02912',
    state: 'RI',
    admin1: 'RI',
    stateName: 'Rhode Island',
    geo: 'zip',
    zip: '02912',
    population: 4739,
    asciiname: undefined,
  };
  const plainObj = { ...loc};
  assert.deepStrictEqual(plainObj, expected);
});

test('autoComplete', () => {
  const expected = [
    {
      id: 293397,
      value: 'Tel Aviv, Israel',
      asciiname: 'Tel Aviv',
      admin1: 'Tel Aviv',
      country: 'Israel',
      cc: 'IL',
      latitude: 32.08088,
      longitude: 34.78057,
      timezone: 'Asia/Jerusalem',
      population: 432892,
      geo: 'geoname',
    },
  ];
  const result = db.autoComplete('tel', true);
  for (const res of result) {
    delete res.rank;
  }
  assert.deepStrictEqual(result, expected);
});

test('autoCompleteBerlin', () => {
  const result = db.autoComplete('BERL', true);
  assert.strictEqual(result.length > 0, true, 'Should find Berlin');
  const berlin = result[0];
  assert.strictEqual(berlin.value, 'Berlin, Germany');
});

test('autoCompleteZip', () => {
  const expected = [
    {
      id: '65807',
      value: 'Springfield, MO 65807',
      admin1: 'MO',
      asciiname: 'Springfield',
      country: 'United States',
      cc: 'US',
      latitude: 37.171008,
      longitude: -93.331857,
      timezone: 'America/Chicago',
      population: 55168,
      geo: 'zip',
    },
    {
      id: '62704',
      value: 'Springfield, IL 62704',
      admin1: 'IL',
      asciiname: 'Springfield',
      country: 'United States',
      cc: 'US',
      latitude: 39.771921,
      longitude: -89.686047,
      timezone: 'America/Chicago',
      population: 39157,
      geo: 'zip',
    },
  ];
  const result = db.autoComplete('6', true);
  assert.deepStrictEqual(result, expected);
});

test('autoCompleteZip-9', () => {
  const expected = [
    {
      id: '90035',
      value: 'Los Angeles, CA 90035',
      admin1: 'CA',
      asciiname: 'Los Angeles',
      country: 'United States',
      cc: 'US',
      latitude: 34.052107,
      longitude: -118.385271,
      timezone: 'America/Los_Angeles',
      population: 31080,
      geo: 'zip',
    },
  ];
  const result = db.autoComplete('90', true);
  assert.deepStrictEqual(result, expected);
  const result2 = db.autoComplete('9', true);
  assert.deepStrictEqual(result2, expected);
});

test('autoCompleteZipPlus4', () => {
  const expected = [
    {
      id: '62704',
      value: 'Springfield, IL 62704',
      admin1: 'IL',
      asciiname: 'Springfield',
      country: 'United States',
      cc: 'US',
      latitude: 39.771921,
      longitude: -89.686047,
      timezone: 'America/Chicago',
      population: 39157,
      geo: 'zip',
    },
  ];
  const result = db.autoComplete('62704-1234', true);
  assert.deepStrictEqual(result, expected);
});

test('autoCompleteZipMerge', () => {
  const expected = [
    {
      id: 5417598,
      value: 'Colorado Springs, Colorado, USA',
      admin1: 'Colorado',
      country: 'United States',
      cc: 'US',
      latitude: 38.83388,
      longitude: -104.82136,
      timezone: 'America/Denver',
      geo: 'geoname',
      population: 456568,
      asciiname: 'Colorado Springs',
    },
    {
      id: 952865,
      value: 'Springs, Gauteng, South Africa',
      admin1: 'Gauteng',
      country: 'South Africa',
      cc: 'ZA',
      latitude: -26.25,
      longitude: 28.4,
      timezone: 'Africa/Johannesburg',
      geo: 'geoname',
      population: 186394,
      asciiname: 'Springs',
    },
    {
      id: 4409896,
      value: 'Springfield, Missouri, USA',
      admin1: 'Missouri',
      country: 'United States',
      cc: 'US',
      latitude: 37.21533,
      longitude: -93.29824,
      timezone: 'America/Chicago',
      geo: 'geoname',
      population: 166810,
      asciiname: 'Springfield',
    },
    {
      id: 4951788,
      value: 'Springfield, Massachusetts, USA',
      admin1: 'Massachusetts',
      country: 'United States',
      cc: 'US',
      latitude: 42.10148,
      longitude: -72.58981,
      timezone: 'America/New_York',
      geo: 'geoname',
      population: 154341,
      asciiname: 'Springfield',
    },
    {
      id: '11413',
      value: 'Springfield Gardens, NY 11413',
      admin1: 'NY',
      asciiname: 'Springfield Gardens',
      country: 'United States',
      cc: 'US',
      latitude: 40.665415,
      longitude: -73.749702,
      timezone: 'America/New_York',
      population: 42978,
      geo: 'zip',
    },
    {
      id: '62704',
      value: 'Springfield, IL 62704',
      admin1: 'IL',
      asciiname: 'Springfield',
      country: 'United States',
      cc: 'US',
      latitude: 39.771921,
      longitude: -89.686047,
      timezone: 'America/Chicago',
      population: 39157,
      geo: 'zip',
    },
  ];
  const result = db.autoComplete('Spring', true).slice(0, 6);
  for (const res of result) {
    delete res.rank;
  }
  assert.deepStrictEqual(result, expected);
});

test('autoCompleteZipMerge2', () => {
  const result = db.autoComplete('Providence', true)
      .map((res) => {
        return {
          i: res.id,
          v: res.value,
          p: res.population,
        };
      });
  const expected = [
    {i: 5224151, v: 'Providence, Rhode Island, USA', p: 190934},
    {i: 3571824, v: 'Nassau, New Providence, Bahamas', p: 227940},
    {i: 5221931, v: 'East Providence, Rhode Island, USA', p: 47408},
    {i: 5223681, v: 'North Providence, Rhode Island, USA', p: 33835},
    {i: 5780020, v: 'Providence, Utah, USA', p: 7124},
    {i: 4305295, v: 'Providence, Kentucky, USA', p: 3065},
    {i: '27315', v: 'Providence, NC 27315', p: 1892},
  ];
  assert.deepStrictEqual(result, expected);
});

test('autoCompleteCrossBoundary', () => {
  // Queries whose tokens span the city/admin1 boundary (e.g. a city name
  // followed by the start of its admin1 name) can only match via the combined
  // `longname` FTS column, not any single city/admin1/country column. These
  // guard against the match expression dropping the `longname` term.
  assert.strictEqual(
    db.autoComplete('springfield mass', false)[0]?.value,
    'Springfield, Massachusetts, USA',
  );
  assert.strictEqual(
    db.autoComplete('colorado springs colo', false)[0]?.value,
    'Colorado Springs, Colorado, USA',
  );
  assert.strictEqual(
    db.autoComplete('providence rhode', false)[0]?.value,
    'Providence, Rhode Island, USA',
  );
});

test('autoComplete-no-match', () => {
  const expected = [];
  const result = db.autoComplete('foobar', false);
  assert.deepStrictEqual(result, expected);
});

test('autoComplete-nolatlong', () => {
  const expected = [{
    id: 293807,
    value: 'Ra\'anana, Israel',
    asciiname: 'Ra\'anana',
    admin1: 'Central District',
    country: 'Israel',
    cc: 'IL',
    geo: 'geoname',
  }];
  const result = db.autoComplete('Ra\'a', false);
  for (const res of result) {
    delete res.rank;
  }
  assert.deepStrictEqual(result, expected);
});


test('countryNames', () => {
  const m = db.countryNames;
  assert.strictEqual(typeof m, 'object');
  assert.strictEqual(m.get('ZA'), 'South Africa');
});

test('legacy3', () => {
  // was a Location.lookup() alias registered by @hebcal/cities
  const loc = db.lookupLegacyCity('IL-Petah Tikva');
  assert.notStrictEqual(loc, null);
  assert.strictEqual(loc instanceof Location, true);
  assert.strictEqual(loc.getGeoId(), 293918);
  assert.strictEqual(loc.getCountryCode(), 'IL');
  assert.strictEqual(loc.getIsrael(), true);
  assert.strictEqual(loc.getTzid(), 'Asia/Jerusalem');
  assert.strictEqual(db.lookupLegacyCity('Petach Tikvah').getGeoId(), 293918);
});

test('legacyFallback', () => {
  // a name missing from city2geonameid.json falls back to Location.lookup()
  const name = 'Hebcal Test Fallback City';
  assert.strictEqual(db.lookupLegacyCity(name), null);
  const added = new Location(40.1, -75.2, false, 'America/New_York', name, 'US');
  Location.addLocation(name, added);
  assert.strictEqual(db.lookupLegacyCity(name), added);
});

test('a geonames database without legacy_city is refused', () => {
  const geoPath = path.join(path.dirname(testDbPath), 'old-geonames.sqlite3');
  fs.copyFileSync(testDbPath, geoPath);
  const rw = new DatabaseSync(geoPath);
  rw.exec('DROP TABLE legacy_city');
  rw.close();
  assert.throws(
    () => new GeoDb(logger, testZipsPath, geoPath, {geonamesPollInterval: 0}),
    /no legacy_city table/);
});

test('stateNames', () => {
  assert.strictEqual(db.stateNames.get('RI'), 'Rhode Island');
  assert.strictEqual(db.stateNames.get('DC'), 'Washington, D.C.');
  assert.strictEqual(db.stateNames.get('ZZ'), undefined);
});

test('legacy_city table', () => {
  const stmt = db.geonamesDb.prepare(
    'SELECT geonameid FROM legacy_city WHERE key = ?');
  assert.strictEqual(stmt.get(munge("Be'er Sheva")).geonameid, 295530);
  assert.strictEqual(stmt.get(munge('IL-Petah Tikva')).geonameid, 293918);
  assert.strictEqual(stmt.get(munge('US-Boston')).geonameid, 4930956);
  assert.strictEqual(stmt.get(munge('*nonexistent*')), undefined);
  // one row per normalized key, every entry in the JSON included
  const count = db.geonamesDb.prepare(
    'SELECT count(*) AS n FROM legacy_city').get().n;
  const expected = new Map(
    Object.entries(city2geonameid).map(([name, id]) => [munge(name), id]));
  assert.strictEqual(count, expected.size);
  for (const [key, id] of expected) {
    assert.strictEqual(stmt.get(key).geonameid, id, key);
  }
});

test('geoname_rtree indexes places with population >= 1000 by default', () => {
  const gdb = db.geonamesDb;
  const expected = gdb.prepare(
    'SELECT geonameid FROM geoname WHERE population >= 1000 ORDER BY geonameid').all()
    .map(r => r.geonameid);
  const actual = gdb.prepare(
    'SELECT geonameid FROM geoname_rtree ORDER BY geonameid').all()
    .map(r => r.geonameid);
  assert.ok(actual.length > 0);
  assert.deepStrictEqual(actual, expected);
  // Tel Aviv is a point inside a small box around it
  const ids = gdb.prepare(`SELECT geonameid FROM geoname_rtree
    WHERE minLat >= 32.0 AND maxLat <= 32.2 AND minLon >= 34.7 AND maxLon <= 34.9`)
    .all().map(r => r.geonameid);
  assert.ok(ids.includes(293397), JSON.stringify(ids));
  // rtree stores 32-bit floats, rounding min down and max up, so the
  // point becomes a tiny box that still contains the exact coordinates
  const row = gdb.prepare('SELECT * FROM geoname_rtree WHERE geonameid = ?').get(293397);
  const g = gdb.prepare('SELECT latitude, longitude FROM geoname WHERE geonameid = ?').get(293397);
  assert.ok(row.minLat <= g.latitude && g.latitude <= row.maxLat);
  assert.ok(row.minLon <= g.longitude && g.longitude <= row.maxLon);
  assert.ok(row.maxLat - row.minLat < 1e-5);
  assert.ok(row.maxLon - row.minLon < 1e-5);
});

test('geoname_rtree uses the population option', async () => {
  const dbFilename = path.join(path.dirname(testDbPath), 'rtree-geonames.sqlite3');
  const population = 500000;
  await buildGeonamesSqlite({...buildOpts, dbFilename, population});
  const gdb = new DatabaseSync(dbFilename, {readOnly: true});
  const n = sql => gdb.prepare(sql).get().n;
  const rtreeCount = n('SELECT count(*) AS n FROM geoname_rtree');
  assert.ok(rtreeCount > 0);
  assert.strictEqual(rtreeCount,
    n(`SELECT count(*) AS n FROM geoname WHERE population >= ${population}`));
  assert.ok(rtreeCount < n('SELECT count(*) AS n FROM geoname WHERE population >= 1000'));
  gdb.close();
});

test('strictLegacyCities fails on a geonameid missing from geoname', async () => {
  // the test fixture has a few dozen cities, so most legacy ids are missing
  const dbFilename = path.join(path.dirname(testDbPath), 'strict-geonames.sqlite3');
  await assert.rejects(
    buildGeonamesSqlite({...buildOpts, dbFilename, strictLegacyCities: true}),
    /legacy_city: \d+ of \d+ geonameids not in geoname/);
});

test('alternatenames are loaded into geoname_fulltext', () => {
  // the alternatenames table itself is dropped after the build; check that
  // the (munged, de-duplicated) en/he names made it into the fulltext index
  const sql = `SELECT longname FROM geoname_fulltext
    WHERE geonameid = ? ORDER BY rowid`;
  const stmt = db.geonamesDb.prepare(sql);
  const actual = stmt.all(293807).map(r => r.longname);
  const expected = [
    `Ra'anana, Israel`, // from cities5000.txt
    'רעננה, ישראל',
    `Ra'anana, Israel`, // Ra‘anana
    `Ra'ananah, Israel`, // Ra‘ananah
    `Ra'ananna, Israel`, // Ra‘ananna
    'Raanana, Israel',
  ];
  assert.deepStrictEqual(actual, expected);
});

test('scratch tables are dropped and only used columns are kept', () => {
  const tables = db.geonamesDb
    .prepare(`SELECT name FROM sqlite_schema
      WHERE type = 'table' AND name NOT LIKE 'geoname_fulltext_%'
      AND name NOT LIKE 'geoname_rtree_%'
      ORDER BY name`)
    .all()
    .map(r => r.name);
  assert.deepStrictEqual(tables, [
    'admin1',
    'country',
    'geoname',
    'geoname_fulltext',
    'geoname_rtree',
    'legacy_city',
  ]);
  const columns = table =>
    db.geonamesDb
      .prepare('SELECT name FROM pragma_table_info(?) ORDER BY cid')
      .all(table)
      .map(r => r.name);
  assert.deepStrictEqual(columns('geoname'), [
    'geonameid',
    'name',
    'asciiname',
    'latitude',
    'longitude',
    'country',
    'admin1',
    'population',
    'gtopo30',
    'timezone',
  ]);
  assert.deepStrictEqual(columns('country'), ['ISO', 'Country', 'Continent']);
  assert.deepStrictEqual(columns('legacy_city'), ['key', 'geonameid']);
  assert.deepStrictEqual(columns('admin1'), ['key', 'name', 'asciiname']);
});

test('autoCompleteZipPartial', () => {
  const result = db.autoComplete('Providence, RI 029', true);
  assert.strictEqual(result.length, 12);
  const firstTwo = [{
    id: '02909',
    value: 'Providence, RI 02909',
    admin1: 'RI',
    asciiname: 'Providence',
    country: 'United States',
    cc: 'US',
    latitude: 41.822232,
    longitude: -71.448292,
    timezone: 'America/New_York',
    population: 46119,
    geo: 'zip',
  }, {
    id: '02908',
    value: 'Providence, RI 02908',
    admin1: 'RI',
    asciiname: 'Providence',
    country: 'United States',
    cc: 'US',
    latitude: 41.839296,
    longitude: -71.438804,
    timezone: 'America/New_York',
    population: 38507,
    geo: 'zip',
  }];
  assert.deepStrictEqual(result.slice(0, 2), firstTwo);
});

test('Tel Aviv alias', () => {
  const alias = db.lookupGeoname(293396);
  assert.strictEqual(alias.geoid, 293397);
  assert.strictEqual(alias.getName(), 'Tel Aviv, Israel');
});

test('Chandler Arizona', () => {
  const loc = db.lookupZip('85226');
  const plainObj = { ...loc};
  const expected = {
    name: 'Chandler, AZ 85226',
    latitude: 33.266332,
    longitude: -111.943009,
    elevation: 1157,
    timeZone: 'America/Phoenix',
    horizonElevationAtSunrise: 0,
    horizonElevationAtSunset: 0,
    il: false,
    cc: 'US',
    geoid: '85226',
    state: 'AZ',
    admin1: 'AZ',
    stateName: 'Arizona',
    geo: 'zip',
    zip: '85226',
    population: 40689,
    asciiname: undefined,
  };
  assert.deepStrictEqual(plainObj, expected);
});

test('version', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.strictEqual(GeoDb.version(), pkg.version);
});

test('geonameCityDescr', () => {
  assert.strictEqual(GeoDb.geonameCityDescr('Little Rock', 'Arkansas', 'United States'),
    'Little Rock, Arkansas, USA');
  assert.strictEqual(GeoDb.geonameCityDescr('Berlin', 'State of Berlin', 'Germany'),
    'Berlin, Germany');
});

test('checkGeonamesChanged reopens after atomic rename', () => {
  const dir = path.dirname(testDbPath);
  const geoPath = path.join(dir, 'reopen-geonames.sqlite3');
  fs.copyFileSync(testDbPath, geoPath);
  const db2 = new GeoDb(logger, testZipsPath, geoPath, {geonamesPollInterval: 0});
  try {
    assert.notStrictEqual(db2.lookupGeoname(293397), null);
    assert.strictEqual(db2.checkGeonamesChanged(), false);
    // build replacement file without Tel Aviv, then atomically rename it into place
    const tmpPath = geoPath + '.tmp';
    fs.copyFileSync(testDbPath, tmpPath);
    const rw = new DatabaseSync(tmpPath);
    rw.exec('DELETE FROM geoname WHERE geonameid = 293397');
    rw.close();
    const future = new Date(Date.now() + 60000);
    fs.utimesSync(tmpPath, future, future);
    fs.renameSync(tmpPath, geoPath);
    // cached lookup still returns the stale entry until reopen
    assert.notStrictEqual(db2.lookupGeoname(293397), null);
    assert.strictEqual(db2.checkGeonamesChanged(), true);
    assert.strictEqual(db2.lookupGeoname(293397), null);
    assert.strictEqual(db2.countryNames.get('ZA'), 'South Africa');
    assert.ok(db2.autoComplete('BERL').length > 0);
    assert.strictEqual(db2.checkGeonamesChanged(), false);
  } finally {
    db2.close();
  }
});
