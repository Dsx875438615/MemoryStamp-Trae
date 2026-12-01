export const PLACE_HEADER_BYTES: number
export const PLACE_RECORD_BYTES: number
export const BOUNDARY_HEADER_BYTES: number
export const POLYGON_RECORD_BYTES: number
export const RING_RECORD_BYTES: number
export const LINE_RECORD_BYTES: number
export const COORDINATE_SCALE: number
export function encodePlaces(places: Array<Record<string, unknown>>, countries: Array<Record<string, unknown>>, admin1: Array<Record<string, unknown>>): Buffer
export function decodePlaces(buffer: Buffer | ArrayBuffer): Array<Record<string, unknown>>
export function encodeBoundaries(polygons: Array<Record<string, unknown>>, lines: Array<Record<string, unknown>>): Buffer
export function decodeBoundaries(buffer: Buffer | ArrayBuffer): { polygons: Array<Record<string, unknown>>; lines: Array<Record<string, unknown>> }
