<template>
  <view
    class="bead-canvas"
    :cfg="cfg"
    :change:cfg="painter.applyCfg"
    :patch="patch"
    :change:patch="painter.applyPatch"
  >
    <canvas class="bead-canvas__cv"></canvas>
  </view>
</template>

<script>
export default {
  name: 'BeadCanvas',
  props: {
    cfg: {
      type: Object,
      default: () => ({})
    },
    patch: {
      type: Object,
      default: () => ({})
    }
  }
}
</script>

<script module="painter" lang="renderjs">
const TAU = Math.PI * 2
const MIN_SCALE = 0.28
const MAX_SCALE = 4

export default {
  data() {
    return {}
  },
  mounted() {
    this.cells = new Map()
    this.scale = 1
    this.tx = 0
    this.ty = 0
    this.cell = 14
    this.tool = 'brush'
    this.color = '#1F2124'
    this.showGrid = true
    this.showRuler = true
    this.rulerTop = 60
    this.rulerLeft = 60
    this.fillMode = 'region'
    this.mirrorX = false
    this.mirrorY = false
    this.palette = {
      bg: '#FFFFFF',
      dot: '#D9DDE2',
      major: 'rgba(31, 33, 36, 0.16)',
      hole: '#FFFFFF',
      beadStroke: 'rgba(20, 22, 26, 0.12)'
    }
    this.mode = 'idle'
    this.stroke = null
    this.lastPoint = null
    this.pinch = null
    this._raf = 0
    this._patchV = -1
    this._cmdV = 0
    this._lastNotify = 0
    this._centered = false
    this._mousePan = null
    this._rect = null
    // 拖动整块豆子 / 长按吸色
    this._grab = null
    this._grabSet = null
    this._lp = null
    this._lpTimer = null
    // 参考图铺图状态（世界坐标，跟随画布缩放平移）
    this.overlay = {
      img: null,
      src: '',
      on: false,
      adjust: false,
      opacity: 0.5,
      x: 0,
      y: 0,
      w: 0,
      h: 0
    }
    this._ovDrag = null
    this._ovPinch = null
    this.initDom()
  },
  beforeDestroy() {
    this.teardown()
  },
  beforeUnmount() {
    this.teardown()
  },
  methods: {
    teardown() {
      this.unbindEvents()
      this.cancelLongPress()
      if (this._raf) cancelAnimationFrame(this._raf)
      this._raf = 0
    },
    // ---------- 初始化 ----------
    initDom() {
      const host = this.$el
      if (!host) return
      this.host = host
      this.canvas = host.querySelector('canvas')
      if (!this.canvas) return
      this.ctx = this.canvas.getContext('2d')
      // uni-app H5 会对 canvas 上下文做 HiDPI 代理（__hidpi__），
      // 坐标会自动乘 devicePixelRatio，此时不能再手动 scale，否则会整体放大一倍
      this.hidpi = !!(this.ctx && this.ctx.__hidpi__)

      const wrap = this.canvas.parentElement
      if (wrap && wrap !== host) {
        wrap.style.position = 'absolute'
        wrap.style.left = '0'
        wrap.style.top = '0'
        wrap.style.width = '100%'
        wrap.style.height = '100%'
        wrap.style.overflow = 'visible'
        wrap.style.display = 'block'
        // H5 的 canvas 组件会在画布上盖一层 div，会让指针事件落不到 canvas 上
        const overlays = wrap.querySelectorAll('div')
        for (let i = 0; i < overlays.length; i++) {
          overlays[i].style.pointerEvents = 'none'
        }
      }
      this.canvas.style.position = 'absolute'
      this.canvas.style.left = '0'
      this.canvas.style.top = '0'
      this.canvas.style.display = 'block'
      this.canvas.style.touchAction = 'none'

      this.bindEvents()
      this.resize()
      setTimeout(() => this.resize(), 80)
      // H5 下 renderjs 与逻辑层合并，可直接读取初始 props；App 端由 change: 绑定下发
      if (this.cfg) this.applyCfg(this.cfg)
      if (this.patch) this.applyPatch(this.patch)
      this.notify('onCanvasReady', {})
    },

    bindEvents() {
      this._onTouchStart = (e) => this.onTouchStart(e)
      this._onTouchMove = (e) => this.onTouchMove(e)
      this._onTouchEnd = (e) => this.onTouchEnd(e)
      this._onMouseDown = (e) => this.onMouseDown(e)
      this._onWheel = (e) => this.onWheel(e)
      this._onResize = () => this.resize()
      this._onMouseMove = (e) => this.onMouseMove(e)
      this._onMouseUp = () => this.onMouseUp()

      // 监听挂在容器上，避免 H5 canvas 内部覆盖层吃掉事件
      const target = this.host
      target.addEventListener('touchstart', this._onTouchStart, { passive: false })
      target.addEventListener('touchmove', this._onTouchMove, { passive: false })
      target.addEventListener('touchend', this._onTouchEnd, { passive: false })
      target.addEventListener('touchcancel', this._onTouchEnd, { passive: false })
      target.addEventListener('mousedown', this._onMouseDown)
      target.addEventListener('wheel', this._onWheel, { passive: false })
      window.addEventListener('resize', this._onResize)
    },

    unbindEvents() {
      const target = this.host
      if (target) {
        target.removeEventListener('touchstart', this._onTouchStart)
        target.removeEventListener('touchmove', this._onTouchMove)
        target.removeEventListener('touchend', this._onTouchEnd)
        target.removeEventListener('touchcancel', this._onTouchEnd)
        target.removeEventListener('mousedown', this._onMouseDown)
        target.removeEventListener('wheel', this._onWheel)
      }
      window.removeEventListener('resize', this._onResize)
      window.removeEventListener('mousemove', this._onMouseMove)
      window.removeEventListener('mouseup', this._onMouseUp)
    },

    resize() {
      if (!this.host || !this.canvas || !this.ctx) return
      const w = this.host.clientWidth || window.innerWidth
      const h = this.host.clientHeight || window.innerHeight
      if (!w || !h) return
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      const prevW = this.w
      const prevH = this.h
      this.w = w
      this.h = h
      this.dpr = dpr
      this.canvas.width = Math.round(w * dpr)
      this.canvas.height = Math.round(h * dpr)
      this.canvas.style.width = w + 'px'
      this.canvas.style.height = h + 'px'
      if (!this._centered) {
        this.tx = w / 2
        this.ty = h / 2
        this._centered = true
      } else if (prevW && prevH) {
        this.tx += (w - prevW) / 2
        this.ty += (h - prevH) / 2
      }
      this.requestDraw()
    },

    // ---------- 与逻辑层通信 ----------
    notify(method, payload) {
      // H5 的 renderjs 与逻辑层合并，ownerInstance 指向画布组件自身，
      // 因此优先用逻辑层注入的桥函数把事件转给页面
      if (typeof window !== 'undefined' && typeof window.__pdBridge === 'function') {
        window.__pdBridge(method, payload)
        return
      }
      const inst = this.$ownerInstance
      if (inst && typeof inst.callMethod === 'function') {
        inst.callMethod(method, payload)
      }
    },

    notifyView() {
      const now = Date.now()
      if (now - this._lastNotify < 80) return
      this._lastNotify = now
      this.notify('onViewChange', { scale: this.scale })
    },

    // ---------- 配置 / 数据同步 ----------
    applyCfg(cfg) {
      if (!cfg) return
      if (!this.cells) this.cells = new Map()
      if (cfg.theme && cfg.theme.bg) this.palette = cfg.theme
      if (cfg.tool) this.tool = cfg.tool
      if (cfg.color) this.color = cfg.color
      if (cfg.showGrid !== undefined) this.showGrid = cfg.showGrid
      if (cfg.showRuler !== undefined) this.showRuler = cfg.showRuler
      if (cfg.rulerInset) {
        this.rulerTop = cfg.rulerInset.top || 60
        this.rulerLeft = cfg.rulerInset.left || 60
      }
      if (cfg.fillMode) this.fillMode = cfg.fillMode
      if (cfg.mirror) {
        this.mirrorX = !!cfg.mirror.x
        this.mirrorY = !!cfg.mirror.y
      }
      if (cfg.overlay) this.applyOverlay(cfg.overlay)
      if (cfg.cmd && cfg.cmd.v !== this._cmdV) {
        this._cmdV = cfg.cmd.v
        this.runCommand(cfg.cmd.type)
        return
      }
      this.requestDraw()
    },

    applyOverlay(cfg) {
      const ov = this.overlay
      if (!ov) return
      if (typeof cfg.opacity === 'number') ov.opacity = Math.max(0.03, Math.min(1, cfg.opacity))
      ov.on = !!cfg.on
      ov.adjust = !!cfg.adjust && ov.on
      if (cfg.src && cfg.src !== ov.src) {
        ov.src = cfg.src
        ov.img = null
        ov.w = 0
        this.loadOverlayImage(cfg.src)
      }
      if (!ov.on) {
        ov.adjust = false
        this._ovDrag = null
        this._ovPinch = null
      }
      this.requestDraw()
    },

    loadOverlayImage(src) {
      if (typeof Image === 'undefined') return
      let url = src
      // App 端相册 / 临时目录路径需转成可加载的 file:// 地址
      if (typeof plus !== 'undefined' && plus.io && !/^(https?:|blob:|file:|data:)/.test(src)) {
        try {
          url = plus.io.convertLocalFileSystemURL(src)
        } catch (e) {
          url = src
        }
      }
      const img = new Image()
      img.onload = () => {
        if (this.overlay.src !== src) return
        this.overlay.img = img
        this.placeOverlay()
        this.requestDraw()
      }
      img.src = url
    },

    // 铺满当前视图中央，宽度约为视口的 62%
    placeOverlay() {
      const ov = this.overlay
      if (!ov.img || !ov.img.width || !this.scale) return
      const worldW = (this.w * 0.62) / this.scale
      ov.w = worldW
      ov.h = worldW * (ov.img.height / ov.img.width)
      ov.x = (this.w / 2 - this.tx) / this.scale - ov.w / 2
      ov.y = (this.h / 2 - this.ty) / this.scale - ov.h / 2
    },

    drawOverlay(ctx) {
      const ov = this.overlay
      if (!ov || !ov.on || !ov.img || !ov.w) return
      const s = this.scale
      const dx = this.tx + ov.x * s
      const dy = this.ty + ov.y * s
      const dw = ov.w * s
      const dh = ov.h * s
      if (dx > this.w || dy > this.h || dx + dw < 0 || dy + dh < 0) return
      ctx.globalAlpha = ov.opacity
      ctx.drawImage(ov.img, dx, dy, dw, dh)
      ctx.globalAlpha = 1
      if (ov.adjust) {
        ctx.strokeStyle = '#FF6A3D'
        ctx.lineWidth = this.hidpi ? this.dpr : 1
        ctx.setLineDash([5, 4])
        ctx.strokeRect(dx, dy, dw, dh)
        ctx.setLineDash([])
      }
    },

    applyPatch(patch) {
      if (!patch || patch.v === this._patchV) return
      if (!this.cells) this.cells = new Map()
      this._patchV = patch.v
      if (patch.reset) this.cells.clear()
      const ops = patch.ops || []
      for (let i = 0; i < ops.length; i++) {
        const op = ops[i]
        const key = op[0] + ',' + op[1]
        if (op[2] == null) this.cells.delete(key)
        else this.cells.set(key, { x: op[0], y: op[1], c: op[2] })
      }
      this.requestDraw()
    },

    runCommand(type) {
      if (type === 'zoomin') {
        this.zoomAt({ x: this.w / 2, y: this.h / 2 }, this.scale * 1.3)
      } else if (type === 'zoomout') {
        this.zoomAt({ x: this.w / 2, y: this.h / 2 }, this.scale / 1.3)
      } else if (type === 'reset') {
        this.scale = 1
        this.tx = this.w / 2
        this.ty = this.h / 2
        this.requestDraw()
        this.notifyView()
      } else if (type === 'fit') {
        this.fitView()
      }
    },

    fitView() {
      if (!this.cells || !this.cells.size) {
        this.scale = 1
        this.tx = this.w / 2
        this.ty = this.h / 2
        this.requestDraw()
        this.notifyView()
        return
      }
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      this.cells.forEach((item) => {
        if (item.x < minX) minX = item.x
        if (item.x > maxX) maxX = item.x
        if (item.y < minY) minY = item.y
        if (item.y > maxY) maxY = item.y
      })
      const pad = 48
      const bw = Math.max(1, maxX - minX + 1) * this.cell
      const bh = Math.max(1, maxY - minY + 1) * this.cell
      let s = Math.min((this.w - pad * 2) / bw, (this.h - pad * 2) / bh)
      s = Math.min(MAX_SCALE, Math.max(0.4, s))
      this.scale = s
      const cx = ((minX + maxX) / 2) * this.cell
      const cy = ((minY + maxY) / 2) * this.cell
      this.tx = this.w / 2 - cx * s
      this.ty = this.h / 2 - cy * s
      this.requestDraw()
      this.notifyView()
    },

    // ---------- 绘制 ----------
    requestDraw() {
      if (this._raf || !this.ctx) return
      this._raf = requestAnimationFrame(() => {
        this._raf = 0
        this.draw()
      })
    },

    draw() {
      const ctx = this.ctx
      if (!ctx) return
      const { w, h } = this
      const s = this.hidpi ? 1 : this.dpr
      ctx.setTransform(s, 0, 0, s, 0, 0)
      ctx.fillStyle = this.palette.bg
      ctx.fillRect(0, 0, w, h)
      this.drawOverlay(ctx)
      this.drawGrid(ctx)
      this.drawMirrorAxis(ctx)
      this.drawBeads(ctx)
      this.drawRuler(ctx)
    },

    // 镜像对称的参考轴（对齐网格 0 点）
    drawMirrorAxis(ctx) {
      if (!this.mirrorX && !this.mirrorY) return
      const step = this.cell * this.scale
      const unit = this.hidpi ? this.dpr : 1
      ctx.save()
      ctx.strokeStyle = 'rgba(255, 106, 61, 0.42)'
      ctx.lineWidth = unit
      ctx.setLineDash([6 * unit, 5 * unit])
      if (this.mirrorX) {
        const sx = Math.round(this.tx) + 0.5
        ctx.beginPath()
        ctx.moveTo(sx, 0)
        ctx.lineTo(sx, this.h)
        ctx.stroke()
      }
      if (this.mirrorY) {
        const sy = Math.round(this.ty) + 0.5
        ctx.beginPath()
        ctx.moveTo(0, sy)
        ctx.lineTo(this.w, sy)
        ctx.stroke()
      }
      ctx.restore()
    },

    // 画布边缘的行列坐标标尺（每 5 格标号）
    drawRuler(ctx) {
      if (!this.showRuler) return
      const step = this.cell * this.scale
      if (step < 9) return
      const { w, h } = this
      const size = 9
      ctx.save()
      ctx.font = `${this.hidpi ? 500 : 400} ${size}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`
      ctx.fillStyle = this.palette.ruler || this.palette.dot
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      const topY = this.rulerTop
      const x0 = Math.ceil(-this.tx / step / 5) * 5
      const x1 = Math.floor((w - this.tx) / step)
      for (let gx = x0; gx <= x1; gx += 5) {
        const sx = this.tx + gx * step
        if (sx < this.rulerLeft || sx > w - 14) continue
        this.drawRulerText(ctx, String(gx), sx, topY, 'center')
      }
      const y0 = Math.ceil(-this.ty / step / 5) * 5
      const y1 = Math.floor((h - this.ty) / step)
      for (let gy = y0; gy <= y1; gy += 5) {
        const sy = this.ty + gy * step
        if (sy < topY + 14 || sy > h - 22) continue
        this.drawRulerText(ctx, String(gy), this.rulerLeft, sy, 'left')
      }
      ctx.restore()
    },

    // 数字加一圈底色描边，压在豆子上也能看清
    drawRulerText(ctx, text, x, y, align) {
      const { palette } = this
      ctx.save()
      ctx.textAlign = align
      ctx.lineWidth = this.hidpi ? 3 * this.dpr : 3
      ctx.strokeStyle = palette.bg
      ctx.strokeText(text, x, y)
      ctx.fillStyle = palette.ruler || palette.dot
      ctx.fillText(text, x, y)
      ctx.restore()
    },

    drawGrid(ctx) {
      if (!this.showGrid) return
      const { scale, cell, tx, ty, w, h, palette } = this
      const step = cell * scale
      if (step <= 2) return
      const x0 = Math.floor((-tx - step) / step)
      const x1 = Math.ceil((w - tx + step) / step)
      const y0 = Math.floor((-ty - step) / step)
      const y1 = Math.ceil((h - ty + step) / step)

      if (step >= 6) {
        const r = step >= 16 ? 1.3 : 1
        ctx.fillStyle = palette.dot
        ctx.beginPath()
        for (let gx = x0; gx <= x1; gx++) {
          const sx = gx * step + tx
          for (let gy = y0; gy <= y1; gy++) {
            const sy = gy * step + ty
            ctx.moveTo(sx + r, sy)
            ctx.arc(sx, sy, r, 0, TAU)
          }
        }
        ctx.fill()
      }

      // 每 10 格一条浅线，方便在大画布里定位
      ctx.strokeStyle = palette.major
      ctx.lineWidth = this.hidpi ? this.dpr : 1
      ctx.beginPath()
      const startX = Math.ceil(x0 / 10) * 10
      for (let gx = startX; gx <= x1; gx += 10) {
        const sx = Math.round(gx * step + tx) + 0.5
        ctx.moveTo(sx, 0)
        ctx.lineTo(sx, h)
      }
      const startY = Math.ceil(y0 / 10) * 10
      for (let gy = startY; gy <= y1; gy += 10) {
        const sy = Math.round(gy * step + ty) + 0.5
        ctx.moveTo(0, sy)
        ctx.lineTo(w, sy)
      }
      ctx.stroke()
    },

    drawBeads(ctx) {
      const { scale, cell, tx, ty, w, h, palette } = this
      if (!this.cells || !this.cells.size) return
      const step = cell * scale
      const minGX = Math.floor((-tx - step) / step)
      const maxGX = Math.ceil((w - tx + step) / step)
      const minGY = Math.floor((-ty - step) / step)
      const maxGY = Math.ceil((h - ty + step) / step)
      const rw = cell * 0.46 * scale
      const detailed = step >= 12
      const strokeUnit = this.hidpi ? this.dpr : 1
      const grab = this._grab && (this._grab.dx || this._grab.dy) ? this._grab : null

      ctx.lineWidth = strokeUnit
      ctx.strokeStyle = palette.beadStroke

      this.cells.forEach((item) => {
        if (item.x < minGX || item.x > maxGX || item.y < minGY || item.y > maxGY) return
        if (grab && this._grabSet.has(item.x + ',' + item.y)) return
        this.drawBead(ctx, tx + item.x * step, ty + item.y * step, rw, item.c, detailed)
      })

      // 拖动整块豆子时，用半透明的方式绘制跟手的预览
      if (grab) {
        ctx.globalAlpha = 0.9
        for (let i = 0; i < grab.items.length; i++) {
          const it = grab.items[i]
          this.drawBead(
            ctx,
            tx + (it.x + grab.dx) * step,
            ty + (it.y + grab.dy) * step,
            rw,
            it.c,
            detailed
          )
        }
        ctx.globalAlpha = 1
      }
    },

    drawBead(ctx, cx, cy, rw, color, detailed) {
      ctx.beginPath()
      ctx.arc(cx, cy, rw, 0, TAU)
      ctx.fillStyle = color
      ctx.fill()
      if (!detailed) return
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx - rw * 0.28, cy - rw * 0.3, rw * 0.32, 0, TAU)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx, cy, rw * 0.24, 0, TAU)
      ctx.fillStyle = this.palette.hole
      ctx.fill()
    },

    // ---------- 坐标与落豆 ----------
    localPoint(t) {
      const rect = this._rect || this.getRect()
      return { x: t.clientX - rect.left, y: t.clientY - rect.top }
    },

    getRect() {
      return (this.canvas || this.host).getBoundingClientRect()
    },

    cellAt(p) {
      const step = this.cell * this.scale
      return {
        x: Math.round((p.x - this.tx) / step),
        y: Math.round((p.y - this.ty) / step)
      }
    },

    // 镜像对称：一次落点同时映射到对称位置
    mirrorPoints(gx, gy) {
      if (!this.mirrorX && !this.mirrorY) return [[gx, gy]]
      const pts = [[gx, gy]]
      if (this.mirrorX) pts.push([-gx, gy])
      if (this.mirrorY) pts.push([gx, -gy])
      if (this.mirrorX && this.mirrorY) pts.push([-gx, -gy])
      return pts
    },

    applyCell(gx, gy, color) {
      const key = gx + ',' + gy
      const existed = this.cells.get(key)
      if (color == null) {
        if (!existed) return false
        this.cells.delete(key)
        if (this.stroke) this.stroke.push({ x: gx, y: gy, c: null, prev: existed.c })
        return true
      }
      if (existed && existed.c === color) return false
      this.cells.set(key, { x: gx, y: gy, c: color })
      if (this.stroke) {
        this.stroke.push({ x: gx, y: gy, c: color, prev: existed ? existed.c : null })
      }
      return true
    },

    paintCell(gx, gy, color) {
      const pts = this.mirrorPoints(gx, gy)
      let changed = false
      for (let i = 0; i < pts.length; i++) {
        if (this.applyCell(pts[i][0], pts[i][1], color)) changed = true
      }
      return changed
    },

    // 批量改动，返回可撤销的 stroke items（用于填充、整块拖动）
    applyChanges(changes) {
      const items = []
      for (let i = 0; i < changes.length; i++) {
        const ch = changes[i]
        const key = ch.x + ',' + ch.y
        const existed = this.cells.get(key)
        const prev = existed ? existed.c : null
        const next = ch.c == null ? null : ch.c
        if (prev === next) continue
        if (next == null) this.cells.delete(key)
        else this.cells.set(key, { x: ch.x, y: ch.y, c: next })
        items.push({ x: ch.x, y: ch.y, c: next, prev })
      }
      return items
    },

    // 油漆桶：连通区域填充 / 全图同色替换
    fillAt(p) {
      const cell = this.cellAt(p)
      const existed = this.cells.get(cell.x + ',' + cell.y)
      const target = existed ? existed.c : null
      const next = this.color
      if (target === next) return []
      const changes = []

      if (this.fillMode === 'global') {
        if (target == null) {
          this.notify('onHint', { text: '全图替换要点在已有豆子上' })
          return []
        }
        this.cells.forEach((item) => {
          if (item.c === target) changes.push({ x: item.x, y: item.y, c: next })
        })
        return this.applyChanges(changes)
      }

      // 连通区域填充限制在可视范围附近，避免无限画布上铺满整屏
      const step = this.cell * this.scale
      const minGX = Math.floor((-this.tx - step) / step)
      const maxGX = Math.ceil((this.w - this.tx + step) / step)
      const minGY = Math.floor((-this.ty - step) / step)
      const maxGY = Math.ceil((this.h - this.ty + step) / step)
      const maxCells = 40000
      const seen = new Set()
      const stack = [cell.x, cell.y]
      while (stack.length && changes.length < maxCells) {
        const y = stack.pop()
        const x = stack.pop()
        if (x < minGX || x > maxGX || y < minGY || y > maxGY) continue
        const key = x + ',' + y
        if (seen.has(key)) continue
        seen.add(key)
        const item = this.cells.get(key)
        const c = item ? item.c : null
        if (c !== target) continue
        changes.push({ x: x, y: y, c: next })
        stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1)
      }
      return this.applyChanges(changes)
    },

    // 整块拖动：收集同色连通块
    collectGroup(sx, sy, color) {
      const out = []
      const seen = new Set()
      const stack = [sx, sy]
      while (stack.length && out.length < 20000) {
        const y = stack.pop()
        const x = stack.pop()
        const key = x + ',' + y
        if (seen.has(key)) continue
        seen.add(key)
        const item = this.cells.get(key)
        if (!item || item.c !== color) continue
        out.push({ x: x, y: y, c: color })
        stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1)
      }
      return out
    },

    startGrab(p) {
      const cell = this.cellAt(p)
      const item = this.cells.get(cell.x + ',' + cell.y)
      if (!item) return false
      const items = this.collectGroup(cell.x, cell.y, item.c)
      if (!items.length) return false
      this._grab = { start: cell, dx: 0, dy: 0, items: items }
      this._grabSet = new Set()
      for (let i = 0; i < items.length; i++) this._grabSet.add(items[i].x + ',' + items[i].y)
      this.mode = 'grab'
      return true
    },

    moveGrab(p) {
      const g = this._grab
      if (!g) return
      const cell = this.cellAt(p)
      const dx = cell.x - g.start.x
      const dy = cell.y - g.start.y
      if (dx === g.dx && dy === g.dy) return
      g.dx = dx
      g.dy = dy
      this.requestDraw()
    },

    commitGrab() {
      const g = this._grab
      this._grab = null
      this._grabSet = null
      if (!g) return
      if (!g.dx && !g.dy) {
        this.requestDraw()
        return
      }
      const changes = []
      for (let i = 0; i < g.items.length; i++) {
        changes.push({ x: g.items[i].x, y: g.items[i].y, c: null })
      }
      for (let i = 0; i < g.items.length; i++) {
        changes.push({ x: g.items[i].x + g.dx, y: g.items[i].y + g.dy, c: g.items[i].c })
      }
      const items = this.applyChanges(changes)
      this.mode = 'idle'
      this.requestDraw()
      if (items.length) this.notify('onStroke', { items: items })
    },

    // ---------- 长按吸色 ----------
    startLongPress(p) {
      this.cancelLongPress()
      const cell = this.cellAt(p)
      const existed = this.cells.get(cell.x + ',' + cell.y)
      this._lp = { x: p.x, y: p.y, color: existed ? existed.c : null, fired: false }
      this._lpTimer = setTimeout(() => {
        this._lpTimer = null
        if (!this._lp || this.mode !== 'paint') return
        this.longPressPick()
      }, 460)
    },

    cancelLongPress() {
      if (this._lpTimer) {
        clearTimeout(this._lpTimer)
        this._lpTimer = null
      }
    },

    longPressPick() {
      const lp = this._lp
      if (!lp) return
      lp.fired = true
      // 回滚长按期间已经点上的豆子，再取原本的颜色
      const items = this.stroke || []
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i]
        const key = it.x + ',' + it.y
        if (it.prev == null) this.cells.delete(key)
        else this.cells.set(key, { x: it.x, y: it.y, c: it.prev })
      }
      this.stroke = null
      this.mode = 'idle'
      this.requestDraw()
      this.notify('onPickColor', { color: lp.color })
    },


    paintAt(p, tool) {
      const cell = this.cellAt(p)
      const activeTool = tool || this.tool
      const color = activeTool === 'eraser' ? null : this.color
      return this.paintCell(cell.x, cell.y, color)
    },

    paintLine(from, to, tool) {
      if (!from) {
        this.paintAt(to, tool)
        return
      }
      const stepPx = Math.max(2, this.cell * this.scale * 0.32)
      const dist = Math.hypot(to.x - from.x, to.y - from.y)
      const n = Math.min(160, Math.max(1, Math.ceil(dist / stepPx)))
      for (let i = 1; i <= n; i++) {
        const t = i / n
        this.paintAt(
          { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
          tool
        )
      }
    },

    pickAt(p) {
      const cell = this.cellAt(p)
      const item = this.cells.get(cell.x + ',' + cell.y)
      this.notify('onPickColor', { color: item ? item.c : null })
    },

    commitStroke() {
      if (this.stroke && this.stroke.length) {
        this.notify('onStroke', { items: this.stroke })
      }
      this.stroke = null
      this.mode = 'idle'
    },

    // ---------- 手势 ----------
    onTouchStart(e) {
      if (e.cancelable) e.preventDefault()
      this._rect = this.getRect()
      const touches = e.touches
      if (!touches || !touches.length) return
      if (this.overlay.adjust) {
        if (touches.length >= 2) {
          this.startOverlayPinch(touches)
          return
        }
        const op = this.localPoint(touches[0])
        this.mode = 'ovdrag'
        this._ovDrag = { sx: op.x, sy: op.y, bx: this.overlay.x, by: this.overlay.y }
        return
      }
      if (touches.length >= 2) {
        this.commitStroke()
        this.startPinch(touches)
        return
      }
      const p = this.localPoint(touches[0])
      this.lastPoint = p
      if (this.tool === 'move') {
        this.mode = 'pan'
        this.panStart = p
        this.panBase = { tx: this.tx, ty: this.ty }
        return
      }
      if (this.tool === 'picker') {
        this.mode = 'idle'
        this.pickAt(p)
        return
      }
      if (this.tool === 'fill') {
        this.mode = 'idle'
        const items = this.fillAt(p)
        this.requestDraw()
        if (items.length) this.notify('onStroke', { items: items })
        return
      }
      if (this.tool === 'grab') {
        if (this.startGrab(p)) {
          this.requestDraw()
          return
        }
        // 空白处拖动相当于平移画布
        this.mode = 'pan'
        this.panStart = p
        this.panBase = { tx: this.tx, ty: this.ty }
        return
      }
      this.mode = 'paint'
      this.stroke = []
      this.startLongPress(p)
      this.paintAt(p)
      this.requestDraw()
    },

    onTouchMove(e) {
      if (e.cancelable) e.preventDefault()
      const touches = e.touches
      if (!touches || !touches.length) return
      if (this.overlay.adjust) {
        if (touches.length >= 2) {
          if (this.mode !== 'ovpinch') this.startOverlayPinch(touches)
          this.moveOverlayPinch(touches)
          return
        }
        if (this.mode === 'ovdrag' && this._ovDrag) {
          const op = this.localPoint(touches[0])
          this.overlay.x = this._ovDrag.bx + (op.x - this._ovDrag.sx) / this.scale
          this.overlay.y = this._ovDrag.by + (op.y - this._ovDrag.sy) / this.scale
          this.requestDraw()
          return
        }
      }
      if (touches.length >= 2) {
        if (this.mode !== 'pinch') {
          this.commitStroke()
          this.startPinch(touches)
        }
        this.movePinch(touches)
        return
      }
      const p = this.localPoint(touches[0])
      if (this.mode === 'pan') {
        this.tx = this.panBase.tx + (p.x - this.panStart.x)
        this.ty = this.panBase.ty + (p.y - this.panStart.y)
        this.requestDraw()
      } else if (this.mode === 'grab') {
        this.moveGrab(p)
      } else if (this.mode === 'paint') {
        if (this._lp && this._lp.fired) return
        if (this._lp && Math.hypot(p.x - this._lp.x, p.y - this._lp.y) > 9) {
          this.cancelLongPress()
          this._lp = null
        }
        this.paintLine(this.lastPoint, p)
        this.lastPoint = p
        this.requestDraw()
      }
    },

    onTouchEnd(e) {
      if (e && e.cancelable) e.preventDefault()
      this.cancelLongPress()
      this._lp = null
      if (this.mode === 'grab') this.commitGrab()
      else if (this.mode === 'paint') this.commitStroke()
      this.mode = 'idle'
      this.stroke = null
      this._ovDrag = null
      this._ovPinch = null
      const touches = e && e.touches
      if (touches && touches.length === 1 && !this.overlay.adjust) {
        // 双指松开一指后继续平移，避免手势忽然卡死
        const p = this.localPoint(touches[0])
        this.mode = 'pan'
        this.panStart = p
        this.panBase = { tx: this.tx, ty: this.ty }
        this.lastPoint = p
      }
    },

    // ---------- 铺图调整手势 ----------
    startOverlayPinch(touches) {
      const a = this.localPoint(touches[0])
      const b = this.localPoint(touches[1])
      const ov = this.overlay
      this.mode = 'ovpinch'
      this._ovPinch = {
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        base: { x: ov.x, y: ov.y, w: ov.w, h: ov.h }
      }
    },

    moveOverlayPinch(touches) {
      const p = this._ovPinch
      if (!p) return
      const a = this.localPoint(touches[0])
      const b = this.localPoint(touches[1])
      const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
      const f = Math.min(6, Math.max(0.15, dist / p.dist))
      const ov = this.overlay
      const wx = (p.mx - this.tx) / this.scale
      const wy = (p.my - this.ty) / this.scale
      const relX = p.base.w ? (wx - p.base.x) / p.base.w : 0.5
      const relY = p.base.h ? (wy - p.base.y) / p.base.h : 0.5
      ov.w = Math.max(20, p.base.w * f)
      ov.h = Math.max(20, p.base.h * f)
      ov.x = wx - relX * ov.w
      ov.y = wy - relY * ov.h
      this.requestDraw()
    },

    startPinch(touches) {
      const a = this.localPoint(touches[0])
      const b = this.localPoint(touches[1])
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      this.mode = 'pinch'
      this.pinch = {
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        worldX: (mid.x - this.tx) / this.scale,
        worldY: (mid.y - this.ty) / this.scale,
        startScale: this.scale
      }
    },

    movePinch(touches) {
      const a = this.localPoint(touches[0])
      const b = this.localPoint(touches[1])
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
      let next = this.pinch.startScale * (dist / this.pinch.dist)
      next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next))
      this.scale = next
      this.tx = mid.x - this.pinch.worldX * next
      this.ty = mid.y - this.pinch.worldY * next
      this.requestDraw()
      this.notifyView()
    },

    zoomAt(p, nextScale) {
      const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale))
      const wx = (p.x - this.tx) / this.scale
      const wy = (p.y - this.ty) / this.scale
      this.scale = s
      this.tx = p.x - wx * s
      this.ty = p.y - wy * s
      this.requestDraw()
      this.notifyView()
    },

    onWheel(e) {
      e.preventDefault()
      const p = this.localPoint(e)
      if (this.overlay.adjust && this.overlay.img) {
        // 调整铺图时滚轮缩放参考图
        const ov = this.overlay
        const f = Math.exp(-e.deltaY * 0.0015)
        const wx = (p.x - this.tx) / this.scale
        const wy = (p.y - this.ty) / this.scale
        const relX = (wx - ov.x) / ov.w
        const relY = (wy - ov.y) / ov.h
        ov.w = Math.max(20, ov.w * f)
        ov.h = Math.max(20, ov.h * f)
        ov.x = wx - relX * ov.w
        ov.y = wy - relY * ov.h
        this.requestDraw()
        return
      }
      this.zoomAt(p, this.scale * Math.exp(-e.deltaY * 0.0015))
    },

    // 桌面端调试：鼠标左键绘制 / 滚轮缩放
    onMouseDown(e) {
      if (e.button !== 0) return
      const p = this.localPoint(e)
      if (this.overlay.adjust) {
        this._ovDrag = { sx: p.x, sy: p.y, bx: this.overlay.x, by: this.overlay.y }
        window.addEventListener('mousemove', this._onMouseMove)
        window.addEventListener('mouseup', this._onMouseUp)
        return
      }
      if (this.tool === 'picker') {
        this.pickAt(p)
        return
      }
      if (this.tool === 'fill') {
        const items = this.fillAt(p)
        this.requestDraw()
        if (items.length) this.notify('onStroke', { items })
        return
      }
      if (this.tool === 'grab') {
        if (!this.startGrab(p)) {
          this._mousePan = { start: p, base: { tx: this.tx, ty: this.ty } }
        }
        window.addEventListener('mousemove', this._onMouseMove)
        window.addEventListener('mouseup', this._onMouseUp)
        return
      }
      if (this.tool === 'move') {
        this._mousePan = { start: p, base: { tx: this.tx, ty: this.ty } }
      } else {
        this.mode = 'paint'
        this.stroke = []
        this.lastPoint = p
        this.paintAt(p)
        this.requestDraw()
      }
      window.addEventListener('mousemove', this._onMouseMove)
      window.addEventListener('mouseup', this._onMouseUp)
    },

    onMouseMove(e) {
      const p = this.localPoint(e)
      if (this.overlay.adjust && this._ovDrag) {
        this.overlay.x = this._ovDrag.bx + (p.x - this._ovDrag.sx) / this.scale
        this.overlay.y = this._ovDrag.by + (p.y - this._ovDrag.sy) / this.scale
        this.requestDraw()
      } else if (this.mode === 'grab') {
        this.moveGrab(p)
      } else if (this._mousePan) {
        this.tx = this._mousePan.base.tx + (p.x - this._mousePan.start.x)
        this.ty = this._mousePan.base.ty + (p.y - this._mousePan.start.y)
        this.requestDraw()
      } else if (this.mode === 'paint') {
        this.paintLine(this.lastPoint, p)
        this.lastPoint = p
        this.requestDraw()
      }
    },

    onMouseUp() {
      if (this.mode === 'grab') this.commitGrab()
      else if (this.mode === 'paint') this.commitStroke()
      this._mousePan = null
      this._ovDrag = null
      window.removeEventListener('mousemove', this._onMouseMove)
      window.removeEventListener('mouseup', this._onMouseUp)
    }
  }
}
</script>

<style scoped>
.bead-canvas {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  touch-action: none;
  background-color: #ffffff;
}

.bead-canvas__cv {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
