const EARTH_RADIUS_KM = 6371.0088
const DEG_TO_RAD = Math.PI / 180

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD
  const dLon = (lon2 - lon1) * DEG_TO_RAD
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * DEG_TO_RAD) * Math.cos(lat2 * DEG_TO_RAD) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, a)))
}

export function wrappedLongitudeDelta(lon1: number, lon2: number): number {
  let delta = lon1 - lon2
  if (delta > 180) delta -= 360
  else if (delta < -180) delta += 360
  return delta
}
