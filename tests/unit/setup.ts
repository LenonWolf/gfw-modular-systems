process.env.NEXTAUTH_SECRET = "unit-test-secret-not-a-real-deployment-key-123456789";
process.env.NEXTAUTH_URL = "http://localhost:3000";

process.env.RECUPERACION_HMAC_SECRET = "unit-test-recovery-hmac-secret-distinct-from-session-987654321";

// jsdom no implementa showModal()/close() de <dialog>; polyfill mínimo para las pruebas de UI
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.show = function show(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}
