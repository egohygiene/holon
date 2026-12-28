import Hls from "hls.js";

export function smoke() {
  const player = new Hls({ autoStartLoad: false });
  const idle = player.media === null && !player.config.autoStartLoad;
  player.destroy();
  return idle;
}
