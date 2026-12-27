import uPlot from "uplot";

export function smoke() {
  const chart = new uPlot({
    width: 320, height: 160, series: [{}, { stroke: "black" }],
  }, [[0, 1, 2], [3, 5, 4]], document.body);
  const drawn = chart.data[1][1] === 5 && chart.root.querySelector("canvas") !== null;
  chart.destroy();
  return drawn;
}
