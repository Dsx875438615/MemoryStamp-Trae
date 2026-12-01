export function bboxOf(points) {
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity
  for (const [lon, lat] of points) {
    minLon = Math.min(minLon, lon)
    minLat = Math.min(minLat, lat)
    maxLon = Math.max(maxLon, lon)
    maxLat = Math.max(maxLat, lat)
  }
  return [minLon, minLat, maxLon, maxLat]
}

function longitudeDelta(a, b) {
  let delta = a - b
  if (delta > 180) delta -= 360
  if (delta < -180) delta += 360
  return delta
}

function perpendicularDistance(point, start, end) {
  const dx = longitudeDelta(end[0], start[0])
  const dy = end[1] - start[1]
  if (dx === 0 && dy === 0) return Math.hypot(longitudeDelta(point[0], start[0]), point[1] - start[1])
  const px = longitudeDelta(point[0], start[0])
  const py = point[1] - start[1]
  return Math.abs(dy * px - dx * py) / Math.hypot(dx, dy)
}

function simplifyOpen(points, tolerance) {
  if (points.length <= 2) return points
  const keep = new Uint8Array(points.length)
  keep[0] = 1
  keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    let maximum = tolerance
    let selected = -1
    for (let index = first + 1; index < last; index += 1) {
      const distance = perpendicularDistance(points[index], points[first], points[last])
      if (distance > maximum) {
        maximum = distance
        selected = index
      }
    }
    if (selected >= 0) {
      keep[selected] = 1
      stack.push([first, selected], [selected, last])
    }
  }
  return points.filter((_, index) => keep[index])
}

export function simplifyClosedRing(input, tolerance = 0.0015) {
  const ring = input.map(([lon, lat]) => [lon, lat])
  if (ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop()
  const deduplicated = ring.filter((point, index) => index === 0 || point[0] !== ring[index - 1][0] || point[1] !== ring[index - 1][1])
  if (deduplicated.length <= 4) return [...deduplicated, deduplicated[0]]
  let opposite = 1
  let farthest = -1
  for (let index = 1; index < deduplicated.length; index += 1) {
    const distance = Math.hypot(longitudeDelta(deduplicated[index][0], deduplicated[0][0]), deduplicated[index][1] - deduplicated[0][1])
    if (distance > farthest) {
      farthest = distance
      opposite = index
    }
  }
  const first = simplifyOpen(deduplicated.slice(0, opposite + 1), tolerance)
  const second = simplifyOpen([...deduplicated.slice(opposite), deduplicated[0]], tolerance)
  const simplified = [...first.slice(0, -1), ...second]
  if (simplified.length < 4) return [...deduplicated, deduplicated[0]]
  return simplified
}

export function simplifyOpenLine(points, tolerance = 0.0015) {
  const simplified = simplifyOpen(points, tolerance)
  return simplified.length >= 2 ? simplified : points
}

export function geometryPolygons(geometry, countryIndex, kind, tolerance) {
  const groups = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : []
  return groups.map((polygon) => {
    const rings = polygon.map((ring) => simplifyClosedRing(ring, tolerance))
    return { countryIndex, kind, rings, bbox: bboxOf(rings[0]) }
  })
}

export function geometryLines(geometry, tolerance) {
  const groups = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : []
  return groups.map((points) => {
    const simplified = simplifyOpenLine(points, tolerance)
    return { points: simplified, bbox: bboxOf(simplified) }
  })
}
