// 画布配色：随系统深浅色切换，通过配置下发给 renderjs 绘制层
export const CANVAS_PALETTES = {
  light: {
    bg: '#FFFFFF',
    dot: '#D9DDE2',
    major: 'rgba(31, 33, 36, 0.16)',
    hole: '#FFFFFF',
    beadStroke: 'rgba(20, 22, 26, 0.12)',
    ruler: '#9AA2AB'
  },
  dark: {
    bg: '#161719',
    dot: '#33373D',
    major: 'rgba(255, 255, 255, 0.14)',
    hole: '#161719',
    beadStroke: 'rgba(0, 0, 0, 0.36)',
    ruler: '#6E757E'
  }
}

export function detectTheme() {
  try {
    const info = uni.getSystemInfoSync()
    if (info && (info.theme === 'dark' || info.theme === 'light')) return info.theme
  } catch (e) {
    // 部分平台不返回 theme，继续用媒体查询兜底
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}
