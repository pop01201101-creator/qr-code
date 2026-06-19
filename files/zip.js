/* ──────────────────────────────────────────────
   utils/zip.js — JSZip bulk download helpers
────────────────────────────────────────────── */
import JSZip from 'jszip';

/**
 * Package QR code images into a ZIP file and trigger download.
 *
 * @param {Array<{entry: {id: string, name: string}, dataUrl: string}>} items
 *   — output from batchGenerateQR()
 * @param {string} zipFilename — e.g. "qr-codes-orientation-2024.zip"
 */
export async function downloadQRZip(items, zipFilename = 'qr-codes.zip') {
  const zip = new JSZip();
  const folder = zip.folder('qr-codes');

  for (const { entry, dataUrl } of items) {
    // Strip the "data:image/png;base64," prefix
    const base64 = dataUrl.split(',')[1];
    const safeName = entry.name.replace(/[^a-zA-Z0-9-_]/g, '_');
    const filename = `${entry.id}_${safeName}.png`;
    folder.file(filename, base64, { base64: true });
  }

  // Also include a CSV manifest inside the ZIP
  const manifest = [
    'filename,id,name',
    ...items.map(({ entry }) => {
      const safeName = entry.name.replace(/[^a-zA-Z0-9-_]/g, '_');
      return `"${entry.id}_${safeName}.png","${entry.id}","${entry.name}"`;
    }),
  ].join('\n');
  folder.file('_manifest.csv', manifest);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
