import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { inspectHotspot } from './gunjop-hotspot.mjs';

const dataFolder = process.argv[2];
if (!dataFolder) throw new Error('Usage: node gunjop-telemetry.mjs <CSV folder>');
const maxGapMs = Number(process.argv[3] ?? 10) * 1000;
const lowSpeed = Number(process.argv[4] ?? 1);
const includeSpatial = process.argv[5] === '--spatial';
const includeHotspot = process.argv[5] === '--hotspot';
const includeCoverage = process.argv[5] === '--coverage';
const includeTonnage = process.argv[5] === '--tonnage';
if (!Number.isFinite(maxGapMs) || maxGapMs <= 0 || !Number.isFinite(lowSpeed) || lowSpeed < 0) {
  throw new Error('The telemetry gap must be positive and the speed threshold nonnegative');
}
const routeFrom = 'TAJO JUSTA';
const routeTo = 'BOT-700-DES_RAM_S';

function csv(file) {
  return createInterface({
    input: createReadStream(join(dataFolder, file), { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
}

function truckId(value) {
  return value.replace('-', '');
}

// Use a common time basis for both exports, which contain no offset.
function timestamp(value) {
  return Date.parse(value.replace(' ', 'T') + 'Z');
}

const cycles = [];
let cycleHeaders;
for await (const line of csv('ciclos_202612171428.csv')) {
  const fields = [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))/g)]
    .map(match => match[1]?.replaceAll('""', '"') ?? match[2]);
  if (!cycleHeaders) {
    cycleHeaders = fields;
    continue;
  }
  if (fields.length !== cycleHeaders.length) throw new Error('Unexpected cycle CSV field count');
  const row = Object.fromEntries(cycleHeaders.map((key, index) => [key, fields[index]]));
  const events = ['llega_carguio', 'sale_cargado', 'llega_descarga', 'sale_vacio', 'fin']
    .map(key => timestamp(row[key]));
  if (events.some((event, i) => !Number.isFinite(event) || (i && event < events[i - 1]))) {
    throw new Error('Invalid cycle timestamps');
  }
  cycles.push({
    id: row.ciclo_id, truck: truckId(row.camion), shift: row.turno,
    from: row.carguio, to: row.descarga,
    start: events[0], dumpArrival: events[2], empty: events[3], end: events[4],
    total: events[4] - events[0], duration: events[4] - events[3],
    loadingStage: events[1] - events[0], loadedTravel: events[2] - events[1],
    dumpStage: events[3] - events[2],
    tonnage: readingNumber(row.toneladas), reportedRealTonnage: readingNumber(row.toneladas_reales),
  });
}

const series = new Map();
let telemetryRows = 0;
let invalidSpeed = 0;
for await (const line of csv('telemetria_202612171428.csv')) {
  if (line.startsWith('"camion",')) continue;
  // The telemetry export contains unquoted truck IDs, timestamps and numeric fields.
  const fields = line.split(',');
  const [truck, date, x, y, elevation, value, heading, flow, fuel] = fields;
  const time = timestamp(date);
  if (fields.length !== 9 || !truck || !Number.isFinite(time)) {
    throw new Error('Invalid telemetry row');
  }
  const speed = value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(speed) || speed < 0) invalidSpeed++;
  const id = truckId(truck);
  if (!series.has(id)) series.set(id, []);
  const reading = { time, speed };
  if (includeSpatial || includeHotspot) {
    reading.x = readingNumber(x);
    reading.y = readingNumber(y);
  }
  if (includeHotspot) {
    reading.elevation = readingNumber(elevation);
    reading.heading = readingNumber(heading);
    reading.flow = readingNumber(flow);
    reading.fuel = readingNumber(fuel);
  }
  series.get(id).push(reading);
  telemetryRows++;
}

let repeatedTelemetryTimes = 0;
for (const [truck, readings] of series) {
  readings.sort((a, b) => a.time - b.time);
  const unique = [];
  for (const reading of readings) {
    const last = unique.at(-1);
    if (last?.time === reading.time) {
      repeatedTelemetryTimes++;
      if (last.speed !== reading.speed) last.speed = NaN;
    } else {
      unique.push(reading);
    }
  }
  series.set(truck, unique);
}

function nextArrivalSummary(rows) {
  const next = rows.filter(row => row.nextGap !== undefined);
  return {
    cycles: rows.length,
    withNext: next.length,
    exact: next.filter(row => row.nextGap === 0).length,
    withinOneSecond: next.filter(row => Math.abs(row.nextGap) <= 1000).length,
    endBeforeNext: next.filter(row => row.nextGap > 0).length,
    endAfterNext: next.filter(row => row.nextGap < 0).length,
    nextAtDifferentLoadingArea: next.filter(row => row.differentLoadingArea).length,
    exactAtDifferentLoadingArea: next.filter(row => row.differentLoadingArea && row.nextGap === 0).length,
    nonzeroGapMinutes: quantiles(next.filter(row => row.nextGap !== 0).map(row => row.nextGap / 60000)),
  };
}

function round(value) {
  return Number.isFinite(value) ? Number(value.toFixed(3)) : null;
}

function readingNumber(value) {
  return value.trim() ? Number(value) : NaN;
}

function quantiles(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return [0.1, 0.5, 0.9].map(p => round(sorted[Math.floor((sorted.length - 1) * p)]));
}

function mean(rows, key, divisor = 1) {
  return round(rows.reduce((sum, row) => sum + row[key], 0) / rows.length / divisor);
}

for (const truck of new Set(cycles.map(row => row.truck))) {
  const ordered = cycles.filter(row => row.truck === truck).sort((a, b) => a.start - b.start);
  for (let i = 0; i < ordered.length - 1; i++) {
    ordered[i].nextGap = ordered[i + 1].start - ordered[i].end;
    ordered[i].nextLoadingArea = ordered[i + 1].from;
    ordered[i].differentLoadingArea = ordered[i].from !== ordered[i + 1].from;
  }
}

function firstAfter(readings, time) {
  let low = 0;
  let high = readings.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (readings[middle].time <= time) low = middle + 1;
    else high = middle;
  }
  return low;
}

function match(row, gapLimit = maxGapMs) {
  const readings = series.get(row.truck) ?? [];
  let stopped = 0;
  let zero = 0;
  let moving = 0;
  let mixed = 0;
  let stopRun = 0;
  let longestStop = 0;
  for (let i = Math.max(1, firstAfter(readings, row.empty)); i < readings.length; i++) {
    const before = readings[i - 1];
    const after = readings[i];
    if (before.time >= row.end) break;
    const duration = Math.min(after.time, row.end) - Math.max(before.time, row.empty);
    if (duration <= 0 || after.time - before.time > gapLimit ||
        !Number.isFinite(before.speed) || before.speed < 0 ||
        !Number.isFinite(after.speed) || after.speed < 0) {
      stopRun = 0;
      continue;
    }
    if (before.speed <= lowSpeed && after.speed <= lowSpeed) {
      stopped += duration;
      if (before.speed === 0 && after.speed === 0) zero += duration;
      stopRun += duration;
      longestStop = Math.max(longestStop, stopRun);
    } else {
      stopRun = 0;
      if (before.speed > lowSpeed && after.speed > lowSpeed) moving += duration;
      else mixed += duration;
    }
  }
  const covered = stopped + moving + mixed;
  return { ...row, stopped, zero, moving, mixed, covered, longestStop,
    uncovered: row.duration - covered, coverage: covered / row.duration };
}

function compare(rows) {
  const qualified = rows.filter(row => row.coverage >= 0.9);
  return {
    cycles: rows.length,
    coveragePercentiles: quantiles(rows.map(row => row.coverage).filter(Number.isFinite)),
    noCoveredTime: rows.filter(row => row.covered === 0).length,
    atLeast90PctCovered: qualified.length,
    qualifiedMeanMinutes: Object.fromEntries(
      ['duration', 'stopped', 'zero', 'moving', 'mixed', 'uncovered']
        .map(key => [key, mean(qualified, key, 60000)]),
    ),
    qualifiedMedianLongestLowSpeedMinutes: quantiles(qualified.map(row => row.longestStop / 60000))[1],
    qualifiedCyclesWithFiveMinuteLowSpeedRun: qualified.filter(row => row.longestStop >= 300000).length,
  };
}

function sameLoadingArea(row) {
  return row.nextGap === 0 && !row.differentLoadingArea;
}

function auditCoverage(rows) {
  const thresholds = [10, 30, 60];
  const report = {};
  for (const [truck, truckCycles] of Object.entries(Object.groupBy(rows, row => row.truck))) {
    const readings = series.get(truck) ?? [];
    const gaps = [];
    const detail = truckCycles.map(row => {
      const left = firstAfter(readings, row.empty - 1);
      const right = firstAfter(readings, row.end);
      let maxInteriorGapSeconds = null;
      for (let i = left + 1; i < right; i++) {
        const gap = (readings[i].time - readings[i - 1].time) / 1000;
        gaps.push(gap);
        maxInteriorGapSeconds = Math.max(maxInteriorGapSeconds ?? 0, gap);
      }
      return {
        id: row.id,
        shift: row.shift,
        start: new Date(row.empty).toISOString().slice(0, -1),
        end: new Date(row.end).toISOString().slice(0, -1),
        samples: right - left,
        maxInteriorGapSeconds,
        duration: row.duration,
        covered: thresholds.map(seconds => match(row, seconds * 1000).covered),
      };
    });
    const duration = detail.reduce((sum, row) => sum + row.duration, 0);
    const zeroSampleWindows = detail.filter(row => row.samples === 0);
    const worstGap = detail.toSorted((a, b) => (b.maxInteriorGapSeconds ?? 0) - (a.maxInteriorGapSeconds ?? 0))[0];
    report[truck] = {
      cycles: detail.length,
      zeroSampleWindows: zeroSampleWindows.length,
      zeroTimeCoveredAt10Seconds: detail.filter(row => row.covered[0] === 0).length,
      gapSecondsPercentiles: quantiles(gaps),
      byThreshold: thresholds.map((maxGapSeconds, index) => ({
        maxGapSeconds,
        weightedCoverage: round(detail.reduce((sum, row) => sum + row.covered[index], 0) / duration),
        withAtLeast90Percent: detail.filter(row => row.duration > 0 && row.covered[index] / row.duration >= 0.9).length,
      })),
      sampleZeroWindow: zeroSampleWindows[0] ?? null,
      largestObservedGapWindow: worstGap,
    };
  }
  return report;
}

function compareTonnage(rows) {
  const paired = rows.filter(row => Number.isFinite(row.tonnage) && row.tonnage > 0 &&
    Number.isFinite(row.reportedRealTonnage) && row.reportedRealTonnage > 0);
  const differences = paired.map(row => row.reportedRealTonnage - row.tonnage);
  return {
    rows: rows.length,
    positivePairs: paired.length,
    reportedRealGreater: differences.filter(value => value > 0).length,
    reportedRealEqual: differences.filter(value => value === 0).length,
    tonnagePercentiles: quantiles(paired.map(row => row.tonnage)),
    reportedRealPercentiles: quantiles(paired.map(row => row.reportedRealTonnage)),
    differencePercentiles: quantiles(differences),
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function hasPosition(reading) {
  return Number.isFinite(reading?.x) && Number.isFinite(reading?.y);
}

function eventPosition(row, key) {
  const readings = series.get(row.truck);
  const index = firstAfter(readings, row[key]);
  const closest = [readings[index - 1], readings[index]].filter(hasPosition)
    .sort((a, b) => Math.abs(a.time - row[key]) - Math.abs(b.time - row[key]))[0];
  return closest && Math.abs(closest.time - row[key]) <= 3000 ? closest : undefined;
}

function siteCenter(rows, keys) {
  const points = rows.flatMap(row => keys.map(key => eventPosition(row, key))).filter(Boolean);
  const center = { x: quantiles(points.map(p => p.x))[1], y: quantiles(points.map(p => p.y))[1] };
  return { ...center, samples: points.length, distancePercentiles: quantiles(points.map(p => distance(p, center))) };
}

function spatialSummary(rows, anchors) {
  const gridSize = 50;
  const radii = [100, 200, 300, 500];
  const zones = radii.map(radius => ({ radius, load: 0, dump: 0, away: 0 }));
  const grid = new Map();
  let zeroMs = 0;
  let mappedMs = 0;
  let stops = 0;
  for (const row of rows) {
    const readings = series.get(row.truck);
    const cycleCells = new Map();
    let inStop = false;
    for (let i = Math.max(1, firstAfter(readings, row.empty)); i < readings.length; i++) {
      const a = readings[i - 1];
      const b = readings[i];
      if (a.time >= row.end) break;
      const duration = Math.min(b.time, row.end) - Math.max(a.time, row.empty);
      if (duration <= 0 || b.time - a.time > maxGapMs) {
        inStop = false;
        continue;
      }
      const zero = a.speed === 0 && b.speed === 0;
      if (zero) {
        zeroMs += duration;
        if (!inStop) stops++;
      }
      inStop = zero;
      if (!hasPosition(a) || !hasPosition(b)) continue;
      const position = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const x = Math.floor(position.x / gridSize) * gridSize + gridSize / 2;
      const y = Math.floor(position.y / gridSize) * gridSize + gridSize / 2;
      const key = `${x},${y}`;
      if (!grid.has(key)) grid.set(key, {
        x, y, travelMs: 0, zeroMs: 0, cyclesWithZero: 0, maxCycleZeroMs: 0, trucks: new Set(), dates: new Set(),
      });
      const cell = grid.get(key);
      if (!zero) {
        cell.travelMs += duration;
        continue;
      }
      mappedMs += duration;
      cell.zeroMs += duration;
      cycleCells.set(key, (cycleCells.get(key) ?? 0) + duration);
      const loading = distance(position, anchors.load);
      const dump = distance(position, anchors.dump);
      for (const zone of zones) {
        const label = Math.min(loading, dump) > zone.radius ? 'away' : loading < dump ? 'load' : 'dump';
        zone[label] += duration;
      }
    }
    for (const [key, duration] of cycleCells) {
      const cell = grid.get(key);
      cell.cyclesWithZero++;
      cell.maxCycleZeroMs = Math.max(cell.maxCycleZeroMs, duration);
      cell.trucks.add(row.truck);
      cell.dates.add(new Date(row.start).toISOString().slice(0, 10));
    }
  }
  return {
    cycles: rows.length, stops, zeroMinutes: round(zeroMs / 60000), positionCoverage: round(mappedMs / zeroMs),
    zones: zones.map(({ radius, ...times }) => ({
      radius, ...Object.fromEntries(Object.entries(times).map(([key, ms]) => [key, round(ms / mappedMs)])),
    })),
    grid: Array.from(grid.values(), cell => [
      cell.x, cell.y, round(cell.zeroMs / 60000), round(cell.travelMs / 60000),
      cell.cyclesWithZero, cell.trucks.size, cell.dates.size, round(cell.maxCycleZeroMs / 60000),
    ]),
  };
}

const route = cycles.filter(row => row.from === routeFrom && row.to === routeTo);
const byShift = {};
const spatialGroups = { long: [], rest: [] };
const coverageGroups = { long: [], rest: [] };
for (const shift of new Set(route.map(row => row.shift))) {
  const ranked = route.filter(row => row.shift === shift).sort((a, b) => b.total - a.total).map(row => match(row));
  const cutoff = Math.ceil(ranked.length / 10);
  const long = ranked.slice(0, cutoff);
  const rest = ranked.slice(cutoff);
  if (includeCoverage) {
    coverageGroups.long.push(...long);
    coverageGroups.rest.push(...rest);
  }
  if (includeHotspot) {
    const longIds = new Set(long.map(row => row.id));
    for (const row of cycles) {
      if (longIds.has(row.id)) row.longTargetCycle = true;
    }
  }
  if (includeSpatial) {
    for (const [group, rows] of Object.entries({ long, rest })) {
      spatialGroups[group].push(...rows.filter(row => row.coverage >= 0.9 && sameLoadingArea(row) &&
        ['CA13', 'CA23'].includes(row.truck)));
    }
  }
  byShift[shift] = {
    cycleTable: Object.fromEntries(Object.entries({ long, rest }).map(([key, rows]) => [
      key, Object.fromEntries(['total', 'loadingStage', 'loadedTravel', 'dumpStage', 'duration']
        .map(field => [field, mean(rows, field, 60000)])),
    ])),
    long: compare(long),
    rest: compare(rest),
    longNextArrival: nextArrivalSummary(long),
    byTruck: Object.fromEntries([...new Set(ranked.map(row => row.truck))].map(truck => {
      const longTruck = long.filter(row => row.truck === truck);
      const restTruck = rest.filter(row => row.truck === truck);
      return [truck, {
        long: compare(longTruck),
        rest: compare(restTruck),
        sameLoadingArea: {
          long: compare(longTruck.filter(sameLoadingArea)),
          rest: compare(restTruck.filter(sameLoadingArea)),
        },
      }];
    })),
  };
}
let spatial;
if (includeSpatial) {
  const reference = spatialGroups.rest;
  const anchors = { load: siteCenter(reference, ['start', 'end']), dump: siteCenter(reference, ['dumpArrival', 'empty']) };
  spatial = { anchors, long: spatialSummary(spatialGroups.long, anchors), rest: spatialSummary(reference, anchors) };
}
const hotspot = includeHotspot ? inspectHotspot(series, cycles, maxGapMs) : undefined;
const coverageAudit = includeCoverage ? {
  long: auditCoverage(coverageGroups.long), rest: auditCoverage(coverageGroups.rest),
} : undefined;
const tonnage = includeTonnage ? {
  all: compareTonnage(cycles),
  byTruck: Object.fromEntries(Object.entries(Object.groupBy(cycles, row => row.truck))
    .map(([truck, rows]) => [truck, compareTonnage(rows)])),
} : undefined;
console.log(JSON.stringify({
  maxGapSeconds: maxGapMs / 1000, lowSpeed, telemetryRows, invalidSpeed,
  repeatedTelemetryTimes, fleetNextArrival: nextArrivalSummary(cycles),
  routeNextArrival: nextArrivalSummary(route), byShift, spatial, hotspot, coverageAudit, tonnage,
}, null, 2));
