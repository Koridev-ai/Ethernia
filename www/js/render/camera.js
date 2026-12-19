const MAX_ZOOM = 8;

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.minZoom = 0.2;
    this.vw = 800;
    this.vh = 600;
    this.worldPx = 1;
  }

  setView(vw, vh) {
    this.vw = vw;
    this.vh = vh;
    this.updateMinZoom();
    this.clamp();
  }

  updateMinZoom() {
    this.minZoom = (Math.min(this.vw, this.vh) / this.worldPx) * 0.8;
  }

  fit(worldPx) {
    this.worldPx = worldPx;
    this.updateMinZoom();
    this.zoom = Math.max(this.minZoom, Math.min(this.vw, this.vh) / worldPx);
    this.x = worldPx / 2 - this.vw / this.zoom / 2;
    this.y = worldPx / 2 - this.vh / this.zoom / 2;
    this.clamp();
  }

  cover() {
    this.zoom = Math.max(this.vw, this.vh) / this.worldPx;
    this.x = this.worldPx / 2 - this.vw / this.zoom / 2;
    this.y = this.worldPx / 2 - this.vh / this.zoom / 2;
    this.clamp();
  }

  clamp() {
    const viewW = this.vw / this.zoom;
    const viewH = this.vh / this.zoom;
    this.x = Math.min(Math.max(this.x, -viewW * 0.5), this.worldPx - viewW * 0.5);
    this.y = Math.min(Math.max(this.y, -viewH * 0.5), this.worldPx - viewH * 0.5);
  }

  screenToWorld(sx, sy) {
    return { x: this.x + sx / this.zoom, y: this.y + sy / this.zoom };
  }

  pan(dx, dy) {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
  }

  zoomAt(sx, sy, factor) {
    const before = this.screenToWorld(sx, sy);
    this.zoom = Math.min(Math.max(this.zoom * factor, this.minZoom), MAX_ZOOM);
    this.x = before.x - sx / this.zoom;
    this.y = before.y - sy / this.zoom;
    this.clamp();
  }
}
