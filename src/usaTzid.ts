/** Maps Zip-Codes.com TimeZone IDs to Olson tzids */
export const ZIPCODES_TZ_MAP: Readonly<Record<number, string>> = {
  0: 'UTC',
  4: 'America/Puerto_Rico', // Atlantic (GMT -04:00)
  5: 'America/New_York', //    Eastern  (GMT -05:00)
  6: 'America/Chicago', //     Central  (GMT -06:00)
  7: 'America/Denver', //      Mountain (GMT -07:00)
  8: 'America/Los_Angeles', // Pacific  (GMT -08:00)
  9: 'America/Anchorage', //   Alaska   (GMT -09:00)
  10: 'Pacific/Honolulu', //   Hawaii-Aleutian Islands (GMT -10:00)
  11: 'Pacific/Pago_Pago', //  American Samoa (GMT -11:00)
  13: 'Pacific/Funafuti', //   Marshall Islands (GMT +12:00)
  14: 'Pacific/Guam', //       Guam     (GMT +10:00)
  15: 'Pacific/Palau', //      Palau    (GMT +9:00)
  16: 'Pacific/Chuuk', //      Micronesia (GMT +11:00)
};

/**
 * Converts timezone info from Zip-Codes.com to a standard Olson tzid.
 * @example
 * getUsaTzid('AZ', 7, 'Y'); // 'America/Denver'
 * @param state two-letter all-caps US state abbreviation like 'CA'
 * @param tz positive number, 5=America/New_York, 8=America/Los_Angeles
 * @param dst single char 'Y' or 'N'
 */
export function getUsaTzid(state: string, tz: number, dst: string): string {
  tz = +tz;
  if (tz === 10 && state === 'AK') {
    return 'America/Adak';
  }
  if (tz === 7 && state === 'AZ') {
    return dst === 'Y' ? 'America/Denver' : 'America/Phoenix';
  }
  return ZIPCODES_TZ_MAP[tz];
}
