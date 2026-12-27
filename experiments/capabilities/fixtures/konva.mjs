import Konva from "konva";

export function smoke() {
  const stage = new Konva.Stage({ container: document.body, width: 32, height: 32 });
  const layer = new Konva.Layer();
  stage.add(layer);
  layer.add(new Konva.Rect({ width: 16, height: 16, fill: "red" }));
  layer.draw();
  const red = stage.toCanvas().getContext("2d").getImageData(8, 8, 1, 1).data[0];
  stage.destroy();
  return red === 255;
}
