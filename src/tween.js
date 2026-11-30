// 아주 작은 트윈 도구 — 렌더 루프에서 tickTweens(now)를 호출합니다.

const active = new Set();

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
};

/** duration(ms) 동안 update(진행률 0→1)를 호출하고, 끝나면 resolve */
export function tween(duration, update, easing = ease.inOut) {
  return new Promise((resolve) => {
    active.add({ start: null, duration, update, easing, resolve });
  });
}

export const wait = (ms) => tween(ms, () => {}, ease.linear);

export function tickTweens(now) {
  for (const t of active) {
    if (t.start === null) t.start = now;
    const p = t.duration <= 0 ? 1 : Math.min(1, (now - t.start) / t.duration);
    t.update(t.easing(p));
    if (p >= 1) {
      active.delete(t);
      t.resolve();
    }
  }
}

export function cancelAllTweens() {
  active.clear();
}
