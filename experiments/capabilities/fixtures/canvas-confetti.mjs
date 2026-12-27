import confetti from "canvas-confetti";

export async function smoke() {
  const canvas = document.createElement("canvas");
  const fire = confetti.create(canvas, { useWorker: false });
  await fire({ particleCount: 1, ticks: 1, disableForReducedMotion: true });
  fire.reset();
  return canvas.getContext("2d") !== null;
}
