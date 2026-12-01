export function choosePreferredEnglishAlias(previous, name, alternateId) {
  const candidateName = name.trim()
  if (!candidateName || !Number.isSafeInteger(alternateId)) return previous
  if (!previous || alternateId < previous.alternateId || (alternateId === previous.alternateId && candidateName < previous.name)) {
    return { name: candidateName, alternateId }
  }
  return previous
}

export function selectDisplayName(mainName, asciiName, preferredEnglishAlias) {
  if (preferredEnglishAlias?.trim()) return { name: preferredEnglishAlias.trim(), nameSource: 'preferred_english' }
  if (mainName?.trim()) return { name: mainName.trim(), nameSource: 'geonames_main' }
  if (asciiName?.trim()) return { name: asciiName.trim(), nameSource: 'ascii_fallback' }
  throw new Error('Place has no usable display name')
}
