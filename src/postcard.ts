export const routeStops = [
  [-122.5126, 37.7655],
  [-122.5118, 37.7714],
  [-122.5065, 37.7889],
  [-122.479, 37.818],
  [-122.457, 37.812],
  [-122.426, 37.826],
  [-122.407, 37.804],
  [-122.3968, 37.793],
  [-122.374, 37.802],
  [-122.389, 37.778],
  [-122.3843, 37.767],
  [-122.406, 37.779],
  [-122.4104, 37.793],
  [-122.4367, 37.7922],
  [-122.4199, 37.7801],
  [-122.428, 37.774],
  [-122.454, 37.759],
  [-122.4605, 37.7715],
  [-122.4831, 37.7706],
  [-122.5031, 37.7634],
];

type Position = { x: number; z: number };
const west = -122.529,
  east = -122.355,
  north = 37.842,
  south = 37.74;
const canvas = document.querySelector<HTMLCanvasElement>("#route-map")!;
const ink = canvas.getContext("2d")!;
const paper = document.createElement("canvas");
paper.width = canvas.width;
paper.height = canvas.height;
const pen = paper.getContext("2d")!;
const xy = (lon: number, lat: number) => [
  ((lon - west) / (east - west)) * paper.width,
  ((north - lat) / (north - south)) * paper.height,
];
const fromWorld = (p: Position) => xy(p.x / 3140 - 122.45, 37.79 - p.z / 4000);
let line = routeStops.map(([lon, lat]) => xy(lon, lat));
let marker = line[0];
const cover = new Image();
function redrawBase() {
  const w = paper.width,
    h = paper.height;
  pen.fillStyle = "#90c4c3";
  pen.fillRect(0, 0, w, h);
  if (cover.naturalWidth) {
    // The shipped atlas is equirectangular, with transparent open water.
    const sx = cover.width / 0.55,
      sy = cover.height / 0.36;
    pen.drawImage(
      cover,
      (west + 122.68) * sx,
      (37.965 - north) * sy,
      (east - west) * sx,
      (north - south) * sy,
      0,
      0,
      w,
      h,
    );
  }
  pen.lineJoin = "round";
  pen.beginPath();
  line.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.strokeStyle = "#fff2cd";
  pen.lineWidth = 7;
  pen.stroke();
  pen.setLineDash([8, 6]);
  pen.strokeStyle = "#91445a";
  pen.lineWidth = 3;
  pen.stroke();
  pen.setLineDash([]);
  pen.font = "bold 19px Georgia";
  pen.lineWidth = 4;
  pen.strokeStyle = "#ffecc8";
  pen.fillStyle = "#3e4248";
  for (const [name, lon, lat] of [
    ["Golden Gate", -122.501, 37.827],
    ["Alcatraz", -122.436, 37.832],
    ["Ferry Bldg.", -122.392, 37.792],
    ["Golden Gate Park", -122.49, 37.762],
  ] as const) {
    const [x, y] = xy(lon, lat);
    pen.strokeText(name, x, y);
    pen.fillText(name, x, y);
  }
  repaint();
}
function repaint() {
  ink.drawImage(paper, 0, 0);
  ink.beginPath();
  ink.arc(marker[0], marker[1], 7, 0, 2 * Math.PI);
  ink.fillStyle = "#d64660";
  ink.fill();
  ink.strokeStyle = "#fff6db";
  ink.lineWidth = 3;
  ink.stroke();
}
export function showRoute(points: Position[]) {
  line = points.map(fromWorld);
  marker = line[0];
  redrawBase();
}
export function showPosition(point: Position) {
  const next = fromWorld(point);
  if (Math.hypot(marker[0] - next[0], marker[1] - next[1]) < 2) return;
  marker = next;
  repaint();
}
cover.onload = redrawBase;
cover.src = "/assets/geography/cover.png";
redrawBase();
