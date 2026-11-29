// Directional SVG liquid motion blur controller for scroll velocity streaks.

export function initLiquidOptics() {
  const root = document.documentElement;
  const mbGauss = document.getElementById('mb-gauss');
  const mbDisp = document.getElementById('mb-disp');

  return {
    setLiquidBlur(intensity) {
      if (!mbGauss || !mbDisp) return;
      if (intensity <= 0.02) {
        if (root.classList.contains('is-liquid-blurring')) {
          root.classList.remove('is-liquid-blurring');
          mbGauss.setAttribute('stdDeviation', '0 0');
          mbDisp.setAttribute('scale', '0');
        }
        return;
      }
      root.classList.add('is-liquid-blurring');
      const vBlur = (intensity * 7.5).toFixed(2);
      const disp = (intensity * 9.5).toFixed(2);
      mbGauss.setAttribute('stdDeviation', `0 ${vBlur}`);
      mbDisp.setAttribute('scale', disp);
    },
  };
}
