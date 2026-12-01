// The Parking Web screens: login and the 掛売割引利用明細 download.
// NOT WRITTEN YET: the login URL and the screens of the new Parking Web (from 2027-02-02) have not
// been seen. These two functions are filled in after opening the real pages; until then the job
// stops here with a clear error in download.log.

/** pw: { url, userId, staffId, password } (ユーザーID, 係員ID, password). */
export async function login(page, pw) {
  throw new Error('Parking Web login not configured yet (parkingweb-site.mjs)');
}

/** period: { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD' } JST. Returns the CSV file as a Buffer, unchanged. */
export async function downloadReport(page, period) {
  throw new Error('Parking Web download not configured yet (parkingweb-site.mjs)');
}
