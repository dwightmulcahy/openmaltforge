// This function also runs in the browser via Playwright.
module.exports = async function pdfPageCases() {
  const bytes = text => new TextEncoder().encode(text).buffer;
  const stream = text => '<< /Length ' + text.length + ' >>\nstream\n' + text + '\nendstream';
  const documentBytes = kids => bytes('%PDF-1.7\n' + [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [' + kids + '] /Resources << /Font << /F 5 0 R /G 6 0 R >> >> >>',
    '<< /Type /Page /Contents [7 0 R 8 0 R] >>',
    '<< /Type /Page /Contents 9 0 R >>',
    '<< /Subtype /Type1 /FirstChar 65 /Widths [600 550] >>',
    '<< /Subtype /Type0 /DescendantFonts [<< /DW 500 /W [1 [600 600] 3 5 550] >>] /ToUnicode 10 0 R >>',
    stream('BT /F 12 Tf 1 0 0 1 20 80 Tm (Brew) Tj ET'),
    stream('BT /F 12 Tf 20 40 Td [(A) 0 (B)] TJ ET'),
    stream('BT /G 10 Tf 20 60 Td <00010002000300040005> Tj ET'),
    stream('1 beginbfchar <0001> <0041> endbfchar 2 beginbfrange <0002> <0003> <0042> <0004> <0005> [<0044> <00C9>] endbfrange'),
    '<< /Type /Pages /Kids [2 0 R 4 0 R] >>'
  ].map((obj, i) => (i + 1) + ' 0 obj\n' + obj + '\nendobj\n').join('') + 'trailer << /Root 1 0 R >>\n%%EOF');
  const read = async kids => (await pdfExtract(documentBytes(kids))).map(page => page.lines.map(line => line.text));
  const normal = await read('3 0 R 4 0 R');
  const cyclic = await read('2 0 R 11 0 R 3 0 R 11 0 R');
  const rejected = [];
  for (const input of ['garbage', '%PDF-1.7\n/Encrypt 1 0 R', '%PDF-1.7\n%%EOF']) {
    try {
      await pdfExtract(bytes(input));
      rejected.push(false);
    } catch (error) {
      rejected.push(error instanceof Error && !(error instanceof RangeError));
    }
  }
  return { normal, cyclic, rejected };
};
