const center = { x: 1525, y: 25 };

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function inCell(point) {
  return point.x >= 1500 && point.x < 1550 && point.y >= 0 && point.y < 50;
}

function quantiles(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return [0.1, 0.5, 0.9].map(p => sorted[Math.floor((sorted.length - 1) * p)] ?? null);
}

function firstAfter(points, time) {
  let low = 0;
  let high = points.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (points[mid].time <= time) low = mid + 1;
    else high = mid;
  }
  return low;
}

function nearVisitPosition(points, stopBoundary, reverse = false) {
  const ordered = reverse ? points.toReversed() : points;
  const point = ordered.find(point => distance(point, center) >= 85);
  return point ? {
    x: point.x, y: point.y, elevation: point.elevation,
    secondsFromStop: Math.abs(stopBoundary - point.time) / 1000,
  } : null;
}

export function inspectHotspot(series, cycles, maxGapMs) {
  const episodes = [];
  const cellReadings = {};
  const shortEpisodes = {};
  for (const [truck, readings] of series) {
    const truckCycles = cycles.filter(row => row.truck === truck).sort((a, b) => a.start - b.start);
    cellReadings[truck] = readings.filter(inCell).length;
    shortEpisodes[truck] = 0;
    for (let i = 0; i < readings.length; i++) {
      const first = readings[i];
      if (first.speed !== 0 || !inCell(first)) continue;
      const startIndex = i;
      while (i + 1 < readings.length && readings[i + 1].speed === 0 &&
          inCell(readings[i + 1]) && readings[i + 1].time - readings[i].time <= maxGapMs) {
        i++;
      }
      const last = readings[i];
      const durationSeconds = (last.time - first.time) / 1000;
      if (durationSeconds < 60) {
        shortEpisodes[truck]++;
        continue;
      }

      const middle = (first.time + last.time) / 2;
      const cycle = truckCycles.find(row => row.start <= middle && middle < row.end);
      const during = readings.slice(startIndex, i + 1);
      const before = readings.slice(firstAfter(readings, first.time - 60000), startIndex);
      const after = readings.slice(i + 1, firstAfter(readings, last.time + 60000));
      const approach = readings.slice(firstAfter(readings, first.time - 300000), startIndex);
      const departure = readings.slice(i + 1, firstAfter(readings, last.time + 300000));
      const simultaneous = {};
      for (const [otherTruck, otherReadings] of series) {
        if (otherTruck === truck) continue;
        const nearby = otherReadings.slice(
          firstAfter(otherReadings, first.time - 1), firstAfter(otherReadings, last.time),
        ).filter(point => distance(point, center) <= 100);
        if (nearby.length) {
          simultaneous[otherTruck] = {
            readings: nearby.length,
            atZero: nearby.filter(point => point.speed === 0).length,
            timeBetweenFirstAndLastSeconds: (nearby.at(-1).time - nearby[0].time) / 1000,
          };
        }
      }
      const medianPosition = { x: quantiles(during.map(p => p.x))[1], y: quantiles(during.map(p => p.y))[1] };
      const fuelDeltaFromFlow = during.slice(1).reduce((sum, p, index) => {
        const previous = during[index];
        return sum + (p.flow + previous.flow) / 2 * (p.time - previous.time) / 3600000;
      }, 0);
      episodes.push({
        truck,
        start: new Date(first.time).toISOString().replace('T', ' ').replace('Z', ''),
        durationSeconds,
        readings: during.length,
        cycle: cycle?.id,
        phase: cycle ? (middle < cycle.empty ? 'beforeEmptyDeparture' : 'afterEmptyDeparture') : 'outsideRecordedCycle',
        minutesSinceEmpty: cycle ? (first.time - cycle.empty) / 60000 : null,
        minutesUntilFin: cycle ? (cycle.end - last.time) / 60000 : null,
        route: cycle ? [cycle.from, cycle.to] : null,
        nextLoadingArea: cycle?.nextLoadingArea ?? null,
        longTargetCycle: cycle?.longTargetCycle ?? false,
        position: medianPosition,
        maxSpreadFromMedian: Math.max(...during.map(p => distance(p, medianPosition))),
        elevation: quantiles(during.map(p => p.elevation)),
        heading: quantiles(during.map(p => p.heading)),
        flow: quantiles(during.map(p => p.flow)),
        flowReadings: during.filter(p => Number.isFinite(p.flow)).length,
        zeroFlowReadings: during.filter(p => p.flow === 0).length,
        beforeMovingFlow: quantiles(before.filter(p => p.speed > 1).map(p => p.flow)),
        afterMovingFlow: quantiles(after.filter(p => p.speed > 1).map(p => p.flow)),
        fuelDelta: last.fuel - first.fuel,
        fuelDeltaFromFlow,
        approach: nearVisitPosition(approach, first.time, true),
        departure: nearVisitPosition(departure, last.time),
        simultaneous,
      });
    }
  }
  return { cellReadings, shortEpisodes, episodes, capacity: estimateCapacity(episodes, cycles) };
}

function referenceKey(cycle) {
  return JSON.stringify([cycle.truck, cycle.shift, cycle.from, cycle.to]);
}

function shiftKey(cycle) {
  const date = new Date(cycle.start);
  // A night-shift cycle recorded after midnight belongs to the previous shift date.
  if (cycle.shift === 'B' && date.getUTCHours() < 12) date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10) + ' ' + cycle.shift;
}

function estimateCapacity(episodes, cycles) {
  const linked = episodes.filter(row => row.phase === 'afterEmptyDeparture');
  const linkedIds = new Set(linked.map(row => row.cycle));
  const byId = new Map(cycles.map(cycle => [cycle.id, cycle]));
  const peers = Object.groupBy(cycles.filter(cycle => !linkedIds.has(cycle.id)), referenceKey);
  let stoppedMinutes = 0;
  let comparableMinutes = 0;
  let equivalentLoads = 0;
  let minimumReferenceCycles = Infinity;
  const affectedShifts = new Set();
  for (const episode of linked) {
    const cycle = byId.get(episode.cycle);
    const minutes = episode.durationSeconds / 60;
    stoppedMinutes += minutes;
    affectedShifts.add(shiftKey(cycle));
    const reference = peers[referenceKey(cycle)]?.map(peer => peer.total / 60000).sort((a, b) => a - b);
    if (!reference?.length) continue;
    const middle = (reference.length - 1) / 2;
    const median = (reference[Math.floor(middle)] + reference[Math.ceil(middle)]) / 2;
    if (median <= 0) continue;
    comparableMinutes += minutes;
    equivalentLoads += minutes / median;
    minimumReferenceCycles = Math.min(minimumReferenceCycles, reference.length);
  }
  return {
    linkedEpisodes: linked.length,
    linkedCycles: linkedIds.size,
    affectedShifts: affectedShifts.size,
    stoppedMinutes,
    comparableMinutes,
    minimumReferenceCycles: Number.isFinite(minimumReferenceCycles) ? minimumReferenceCycles : null,
    scenarios: [0.25, 0.5, 1].map(recovery => ({
      recovery,
      recoveredTruckMinutes: comparableMinutes * recovery,
      equivalentLoads: equivalentLoads * recovery,
      equivalentLoadsPerAffectedShift: affectedShifts.size ? equivalentLoads * recovery / affectedShifts.size : null,
    })),
  };
}
