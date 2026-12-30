import { crc32, inflateSync } from "node:zlib";
import { fields } from "./facts.mjs";
import { requireValue, sha256 } from "./source.mjs";

const directory = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/;
const signature = [137, 80, 78, 71, 13, 10, 26, 10];

export function iconPath(path) {
  requireValue(typeof path === "string" && path.length <= 240 &&
    /^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*\.png$/.test(path),
    "Expected a base-relative PNG path");
  return path;
}

// The first profile accepts normalized public assets only. Reject ancillary
// metadata, animation, palettes, interlacing and ambiguous trailing bytes.
export function pngInfo(data) {
  requireValue(data instanceof Uint8Array && data.length <= 4 * 1024 * 1024 &&
    signature.every((byte, i) => data[i] === byte), "Expected a bounded PNG");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let offset = signature.length;
  function chunk(expected) {
    requireValue(offset + 12 <= data.length, "Truncated PNG");
    const size = view.getUint32(offset);
    const start = offset + 8;
    const end = start + size;
    requireValue(end + 4 <= data.length &&
      String.fromCharCode(...data.subarray(offset + 4, start)) === expected &&
      crc32(data.subarray(offset + 4, end)) === view.getUint32(end), "Invalid PNG chunk");
    offset = end + 4;
    return data.subarray(start, end);
  }

  const header = chunk("IHDR");
  requireValue(header.length === 13, "Invalid PNG header");
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[header[9]];
  requireValue(width > 0 && width <= 2048 && height > 0 && height <= 2048 &&
    channels && header[8] === 8 && !header[10] && !header[11] && !header[12],
    "Unsupported PNG encoding or dimensions");

  const compressed = new Uint8Array(data.length);
  let length = 0;
  do {
    const block = chunk("IDAT");
    compressed.set(block, length);
    length += block.length;
  } while (offset + 8 <= data.length && view.getUint32(offset + 4) === 0x49444154);
  requireValue(length && !chunk("IEND").length && offset === data.length, "Invalid PNG end");

  const stride = width * channels + 1;
  const expected = stride * height;
  const { buffer, engine } = inflateSync(compressed.subarray(0, length), {
    info: true, maxOutputLength: expected,
  });
  requireValue(buffer.length === expected && engine.bytesWritten === length, "Invalid PNG stream");
  for (let row = 0; row < height; row++) {
    requireValue(buffer[row * stride] <= 4, "Invalid PNG row filter");
  }
  return { width, height };
}

// Consume an already reviewed route inventory and the exact existing icon
// bytes. Only the manifest is new. The caller retains ownership of assets.
export function webManifest(config, { base, routes }) {
  fields(config, ["name", "start", "icons"]);
  const { name, start, icons } = config;
  requireValue(typeof name === "string" && name && name.trim() === name && name.length <= 120 &&
    !/[\p{Cc}\p{Cf}\p{Cs}\u2028\u2029<>]/u.test(name), "Expected a reviewed public site name");
  requireValue(typeof base === "string" &&
    /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\//.test(base) &&
    directory.test(base.slice(base.indexOf("/", 8) + 1)), "Expected a canonical HTTPS site base");
  requireValue(typeof start === "string" && directory.test(start) && Array.isArray(routes) &&
    routes.some((r) => r.path === start && r.kind === "markdown" && r.canonical === base + start),
    "Expected a reviewed start route");
  requireValue(Array.isArray(icons) && icons.length >= 1 && icons.length <= 8, "Expected 1–8 PNG icons");

  const mount = base.slice(base.indexOf("/", 8));
  const assets = [];
  const links = ['<' + base + 'site.webmanifest>; rel="manifest"; type="application/manifest+json"'];
  const manifest = { name, id: mount, start_url: mount + start, scope: mount, display: "browser", icons: [] };
  for (const icon of icons) {
    fields(icon, ["path", "data"]);
    const path = mount + iconPath(icon.path);
    requireValue(!assets.some((asset) => asset.path === path), "Duplicate PNG path");
    const { width, height } = pngInfo(icon.data);
    requireValue(width === height && width >= 16, "Expected square PNG icons at least 16px wide");
    const sizes = width + "x" + height;
    assets.push({ path, sha256: sha256(icon.data), bytes: icon.data.length, type: "image/png" });
    manifest.icons.push({ src: path, sizes, type: "image/png" });
    links.push("<" + base + icon.path + '>; rel="icon"; type="image/png"; sizes="' + sizes + '"');
  }
  return { body: JSON.stringify(manifest, null, 2) + "\n", links, assets };
}
