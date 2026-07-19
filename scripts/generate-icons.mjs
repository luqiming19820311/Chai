/**
 * Generate extension icons from the approved 拆 artwork.
 *
 * Two sets:
 * - Default: icon16.png, icon48.png, icon128.png
 * - Active:  icon16-on.png, icon48-on.png, icon128-on.png (green status dot)
 */
import puppeteer from "puppeteer";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, "..");
const ICONS_DIR = path.join(ROOT_DIR, "icons");
const SOURCE_ICON = path.join(ROOT_DIR, "拆的图片.png");
const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const SIZES = [
  { size: 128, dotSize: 27, dotStroke: 3, dotOffset: 5 },
  { size: 48, dotSize: 11, dotStroke: 1.5, dotOffset: 2 },
  { size: 16, dotSize: 5, dotStroke: 1, dotOffset: 0 },
];

function buildHtml({ size, dotSize, dotStroke, dotOffset, showDot, sourceData }) {
  return `<!doctype html>
<html>
<head>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: ${size}px; height: ${size}px; background: transparent; overflow: hidden; }
    .icon { position: relative; width: ${size}px; height: ${size}px; }
    .artwork {
      display: block;
      width: 100%;
      height: 100%;
      clip-path: inset(0 round 22%);
    }
    .dot {
      display: ${showDot ? "block" : "none"};
      position: absolute;
      right: ${dotOffset}px;
      bottom: ${dotOffset}px;
      width: ${dotSize}px;
      height: ${dotSize}px;
      border: ${dotStroke}px solid #ffffff;
      border-radius: 50%;
      background: #86efac;
    }
  </style>
</head>
<body>
  <div class="icon">
    <img class="artwork" src="data:image/png;base64,${sourceData}" alt="">
    <span class="dot"></span>
  </div>
</body>
</html>`;
}

async function generate() {
  await mkdir(ICONS_DIR, { recursive: true });
  const sourceData = (await readFile(SOURCE_ICON)).toString("base64");
  const executablePath = process.env.CHROME_PATH
    || (existsSync(MAC_CHROME) ? MAC_CHROME : undefined);
  const browser = await puppeteer.launch({ headless: true, executablePath });
  const page = await browser.newPage();

  try {
    for (const sizeConfig of SIZES) {
      for (const { suffix, showDot } of [
        { suffix: "", showDot: false },
        { suffix: "-on", showDot: true },
      ]) {
        const { size } = sizeConfig;
        await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
        await page.setContent(buildHtml({ ...sizeConfig, showDot, sourceData }), {
          waitUntil: "load",
        });

        const screenshot = await page.screenshot({
          type: "png",
          omitBackground: true,
          clip: { x: 0, y: 0, width: size, height: size },
        });
        const outPath = path.join(ICONS_DIR, `icon${size}${suffix}.png`);
        await writeFile(outPath, screenshot);
        console.log(`Generated ${outPath}`);
      }
    }
  } finally {
    await browser.close();
  }
}

generate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
