const bwipjs = require('bwip-js');
const QRCode = require('qrcode');

/**
 * Generate a Code128 Barcode SVG string for a book copy or member code.
 */
async function generateBarcodeSvg(text) {
  return bwipjs.toSVG({
    bcid: 'code128',
    text: String(text),
    scale: 2,
    height: 12,
    includetext: true,
    textxalign: 'center',
    textcolor: '1E3A5F',
  });
}

/**
 * Generate a QR Code Data URL (PNG base64) for scanning via camera or printing.
 */
async function generateQrDataUrl(text, width = 220) {
  return QRCode.toDataURL(String(text), {
    width,
    margin: 1,
    color: {
      dark: '#1E3A5F',
      light: '#FFFFFF',
    },
  });
}

/**
 * Parse scanned input from USB barcode scanner or camera QR reader.
 * Supports:
 * - Raw barcode: "LIB-0001-01"
 * - QR payload: "LIBCOPY|1|LIB-0001-01"
 */
function parseCopyScanCode(rawCode) {
  const cleaned = String(rawCode || '').trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('LIBCOPY|')) {
    const parts = cleaned.split('|');
    return parts[2] || cleaned;
  }
  return cleaned;
}

module.exports = {
  generateBarcodeSvg,
  generateQrDataUrl,
  parseCopyScanCode,
};
