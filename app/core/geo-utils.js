/* AEGIS GPS · Utilidades de vialidades (OSRM) y geocerca de corredor carretero */
window.AEGIS_GEO = (function () {
  function chunkCoords(coords, size = 80, overlap = 2) {
    if (!Array.isArray(coords) || coords.length <= size) return [coords || []];
    const chunks = [];
    let i = 0;
    while (i < coords.length) {
      const slice = coords.slice(i, i + size);
      chunks.push(slice);
      if (i + size >= coords.length) break;
      i += Math.max(1, size - overlap);
    }
    return chunks;
  }

  async function snapRouteToRoads(latLngs) {
    if (!Array.isArray(latLngs) || latLngs.length < 2) return latLngs || [];
    const chunks = chunkCoords(latLngs, 80, 2);
    const snappedAll = [];

    for (const chunk of chunks) {
      const coordsParam = chunk.map(([lat, lng]) => `${lng},${lat}`).join(";");
      const radiuses = chunk.map(() => "35").join(";");
      const url =
        `https://router.project-osrm.org/match/v1/driving/${coordsParam}` +
        `?overview=full&geometries=geojson&tidy=true&radiuses=${encodeURIComponent(radiuses)}`;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const json = await res.json();
        if (json.code === "Ok" && Array.isArray(json.matchings) && json.matchings.length > 0) {
          json.matchings.forEach((m) => {
            (m.geometry?.coordinates || []).forEach(([lng, lat]) => {
              const last = snappedAll[snappedAll.length - 1];
              if (!last || last[0] !== lat || last[1] !== lng) snappedAll.push([lat, lng]);
            });
          });
        } else {
          chunk.forEach((pt) => snappedAll.push(pt));
        }
      } catch (_) {
        chunk.forEach((pt) => snappedAll.push(pt));
      }
    }
    return snappedAll.length >= 2 ? snappedAll : latLngs;
  }

  function metersToSegment(lat, lng, aLat, aLng, bLat, bLng) {
    const cosLat = Math.cos((lat * Math.PI) / 180);
    const x = lng * cosLat * 111320;
    const y = lat * 110540;
    const x1 = aLng * cosLat * 111320;
    const y1 = aLat * 110540;
    const x2 = bLng * cosLat * 111320;
    const y2 = bLat * 110540;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(x - x1, y - y1);

    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lenSq));
    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
  }

  function minDistanceToRouteMeters(lat, lng, routeLatLngs) {
    if (!Array.isArray(routeLatLngs) || routeLatLngs.length < 2) return Infinity;
    let minDist = Infinity;
    for (let i = 0; i < routeLatLngs.length - 1; i++) {
      const [aLat, aLng] = routeLatLngs[i];
      const [bLat, bLng] = routeLatLngs[i + 1];
      const d = metersToSegment(lat, lng, aLat, aLng, bLat, bLng);
      if (d < minDist) minDist = d;
    }
    return minDist;
  }

  function buildCorridorStatus(lat, lng, routeLatLngs, toleranceM, graceReads, currentOutsideCount) {
    const dist = minDistanceToRouteMeters(lat, lng, routeLatLngs);
    const isOutside = dist > toleranceM;
    const nextCount = isOutside ? currentOutsideCount + 1 : 0;
    return {
      distanceM: dist,
      isOutside,
      outsideCount: nextCount,
      alertTriggered: nextCount >= graceReads,
    };
  }

  return {
    snapRouteToRoads,
    metersToSegment,
    minDistanceToRouteMeters,
    buildCorridorStatus,
  };
})();
