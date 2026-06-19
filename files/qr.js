/* ──────────────────────────────────────────────
   utils/qr.js — QR code generation helpers
   Uses the `qrcode` npm package.
────────────────────────────────────────────── */
import QRCode from 'qrcode';

const DEFAULT_OPTIONS = {
  width: 300,
  margin: 2,
  errorCorrectionLevel: 'M',
  color: {
    dark: '#000000',
    light: '#ffffff',
  },
};

/**
 * Generate a QR code as a data URL (PNG).
 * @param {string} text — the content to encode
 * @param {object} opts — optional overrides
 * @returns {Promise<string>} data URL
 */
export async function generateQRDataURL(text, opts = {}) {
  return QRCode.toDataURL(String(text), { ...DEFAULT_OPTIONS, ...opts });
}

/**
 * Generate a QR code as an SVG string.
 * Useful for embedding directly in HTML.
 * @param {string} text
 * @returns {Promise<string>} SVG string
 */
export async function generateQRSVG(text) {
  return QRCode.toString(String(text), { type: 'svg', ...DEFAULT_OPTIONS });
}

/**
 * Draw a QR code onto a <canvas> element.
 * @param {HTMLCanvasElement} canvas
 * @param {string} text
 */
export async function drawQRToCanvas(canvas, text) {
  return QRCode.toCanvas(canvas, String(text), DEFAULT_OPTIONS);
}

/**
 * Generate QR codes for an array of entries and return
 * an array of { entry, dataUrl } objects.
 * @param {Array<{id: string, name: string}>} entries
 * @param {function} onProgress — called with (completed, total)
 */
export async function batchGenerateQR(entries, onProgress) {
  const results = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const dataUrl = await generateQRDataURL(entry.id);
    results.push({ entry, dataUrl });
    onProgress?.(i + 1, entries.length);
  }
  return results;
}
