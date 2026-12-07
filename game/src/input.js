// Pointer and keyboard input manager mapped to virtual 1280x720 stage coordinates.

import { VIEW } from './config.js';

export function computeViewportTransform(cssWidth, cssHeight) {
  const scale = Math.min(cssWidth / VIEW.width, cssHeight / VIEW.height);
  const drawW = VIEW.width * scale;
  const drawH = VIEW.height * scale;
  const offsetX = (cssWidth - drawW) * 0.5;
  const offsetY = (cssHeight - drawH) * 0.5;
  return { scale, offsetX, offsetY, drawW, drawH };
}

export function createInput(canvas, handlers = {}) {
  const heldKeys = new Set();
  const pointer = { x: VIEW.width * 0.5, y: VIEW.height * 0.5, inside: false };

  function toVirtualCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = computeViewportTransform(rect.width, rect.height);
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    return {
      x: (localX - offsetX) / scale,
      y: (localY - offsetY) / scale,
    };
  }

  function onPointerMove(event) {
    const pos = toVirtualCoords(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.inside = pos.x >= 0 && pos.x <= VIEW.width && pos.y >= 0 && pos.y <= VIEW.height;
    handlers.onHover?.(pos.x, pos.y);
  }

  function onPointerDown(event) {
    handlers.onUserGesture?.();
    const pos = toVirtualCoords(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    if (event.button === 2) {
      handlers.onRightClick?.(pos.x, pos.y);
      return;
    }
    if (event.button === 0) {
      handlers.onClick?.(pos.x, pos.y);
    }
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onKeyDown(event) {
    handlers.onUserGesture?.();
    heldKeys.add(event.code);

    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      handlers.onPauseToggle?.();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      event.preventDefault();
      handlers.onConfirm?.();
      return;
    }
    if (event.code === 'KeyM') {
      handlers.onMuteToggle?.();
      return;
    }
    if (event.code === 'Tab') {
      event.preventDefault();
      handlers.onCycleHotspot?.(event.shiftKey ? -1 : 1);
      return;
    }
    if (event.code === 'Digit1') handlers.onSelectSlot?.(0);
    else if (event.code === 'Digit2') handlers.onSelectSlot?.(1);
    else if (event.code === 'Digit3') handlers.onSelectSlot?.(2);
    else if (event.code === 'Digit4') handlers.onSelectSlot?.(3);
  }

  function onKeyUp(event) {
    heldKeys.delete(event.code);
  }

  function onBlur() {
    heldKeys.clear();
    handlers.onWindowBlur?.();
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function getWalkDirection() {
    const left = heldKeys.has('ArrowLeft') || heldKeys.has('KeyA');
    const right = heldKeys.has('ArrowRight') || heldKeys.has('KeyD');
    if (left && !right) return -1;
    if (right && !left) return 1;
    return 0;
  }

  function destroy() {
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('contextmenu', onContextMenu);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  }

  return {
    pointer,
    getWalkDirection,
    destroy,
  };
}
