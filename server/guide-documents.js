const { PDFDocument, StandardFonts, degrees, rgb } = require("pdf-lib");
const { settings } = require("./guide-store");

const guideSlugs = ["fat-loss", "body-recomp", "muscle-gain"];
const bucket = "ap-private-guides";

async function personalizedDocument(slug, reference) {
  const { url, key } = settings();
  const source = await fetch(new URL(`/storage/v1/object/authenticated/${bucket}/${slug}.pdf`, url), {
    headers: { apikey: key },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!source.ok) throw new Error(`Private guide storage returned ${source.status}`);

  const pdf = await PDFDocument.load(await source.arrayBuffer(), { updateMetadata: false });
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const stamp = `PERSONAL COPY  /  ${reference}`;
  const footerSize = 8;
  const footerWidth = font.widthOfTextAtSize(stamp, footerSize);
  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.min(22, width / 27);
    const span = font.widthOfTextAtSize(stamp, size);
    page.drawText(stamp, {
      x: (width - span * .87) / 2,
      y: (height - span * .5) / 2,
      rotate: degrees(30),
      size,
      font,
      color: rgb(.7, .76, .56),
      opacity: .13,
    });
    page.drawRectangle({ x: 16, y: 9, width: footerWidth + 12, height: 15, color: rgb(.07, .08, .06) });
    page.drawText(stamp, { x: 22, y: 13, size: footerSize, font, color: rgb(.87, .92, .76) });
  }
  return Buffer.from(await pdf.save());
}

module.exports = { guideSlugs, personalizedDocument };
