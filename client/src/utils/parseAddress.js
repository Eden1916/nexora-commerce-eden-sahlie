/**
 * Parses the checkout shipping address string.
 * Format: "Full Name, Street, City PostalCode | Phone: +251912345678"
 *
 * Returns { name, address, phone, raw }
 * Falls back gracefully if the string doesn't match the expected format.
 */
export function parseShippingAddress(raw) {
  if (!raw) return { name: '', address: '', phone: '', raw: '' }

  const phoneSplit = raw.split(' | Phone: ')
  const phone = phoneSplit.length > 1 ? phoneSplit[1].trim() : ''
  const beforePhone = phoneSplit[0].trim()

  // First comma-separated segment is the name
  const firstComma = beforePhone.indexOf(',')
  const name = firstComma !== -1 ? beforePhone.slice(0, firstComma).trim() : beforePhone
  const address = firstComma !== -1 ? beforePhone.slice(firstComma + 1).trim() : ''

  return { name, address, phone, raw }
}
