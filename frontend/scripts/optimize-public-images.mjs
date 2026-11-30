import sharp from "sharp";
import { fileURLToPath } from "node:url";

const inputPath = fileURLToPath(
  new URL("../public/icons/Instagram_icon.png", import.meta.url),
);

const outputPath = fileURLToPath(
  new URL("../public/icons/Instagram_icon.webp", import.meta.url),
);

await sharp(inputPath)
  .resize(64, 64, { fit: "cover" })
  .webp({ alphaQuality: 100, effort: 6, quality: 84 })
  .toFile(outputPath);

process.stdout.write(`Generated ${outputPath}\n`);
