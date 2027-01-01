// Session-only coordination: never open two system permissions in one minute.
export const PERMISSION_GAP_MS = 60_000;
export const PERMISSION_ACTIVITY_EVENT = 'faunex:permission-activity';
let lastRequest = -Infinity;
let requestActive = false;
let positiveActivity = false;
let offered = false;

export function permissionDelay(now = Date.now()) {
  return requestActive ? PERMISSION_GAP_MS : Math.max(0, lastRequest + PERMISSION_GAP_MS - now);
}
export function beginPermissionRequest(now = Date.now()) {
  if (permissionDelay(now) > 0) return false;
  lastRequest = now;
  requestActive = true;
  window.dispatchEvent(new Event(PERMISSION_ACTIVITY_EVENT));
  return true;
}
export function endPermissionRequest() {
  requestActive = false;
  lastRequest = Date.now();
  window.dispatchEvent(new Event(PERMISSION_ACTIVITY_EVENT));
}
export function markPermissionOpportunity() {
  positiveActivity = true;
  window.dispatchEvent(new Event(PERMISSION_ACTIVITY_EVENT));
}
export function hasPermissionOpportunity() { return positiveActivity && !offered; }
export function finishPermissionOpportunity() { offered = true; }
export function resetPermissionOpportunity() { positiveActivity = false; offered = false; }