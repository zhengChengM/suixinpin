<template>
  <canvas
    :id="canvasId"
    type="2d"
    class="bead-canvas-mp"
    :style="canvasStyle"
    @touchstart="onTouchStart"
    @touchmove="onTouchMove"
    @touchend="onTouchEnd"
    @touchcancel="onTouchEnd"
  ></canvas>
</template>

<script>
// 小程序端画布：小程序不支持 renderjs，改用 uni.createCanvasContext 绘制
const TAU = Math.PI * 2
const MIN_SCALE = 0.28
const MAX_SCALE = 4

export default {
  name: 'BeadCanvasMp',
  props: {
    cfg: {
      type: Object,
      default: () => ({})
    },
    patch: {
      type: Object,
      default: () => ({})
    },
    // 小程序里 canvas 必须给明确的像素尺寸，否则 boundingClientRect 为 0
    stageWidth: {
      type: Number,
      default: 0
    },
    stageHeight: {
      type: Number,
      default: 0
    }
  },
  emits: ['stroke', 'pick', 'view', 'ready', 'hint'],
  data() {
    return {
      canvasId: 'pdCanvas'
    }
  },
  computed: {
    canvasStyle() {
      if (!this.stageWidth || !this.stageHeight) return ''
      return `width:${this.stageWidth}px;height:${this.stageHeight}px;`
    }
  },
  watch: {
    cfg(value) {
      this.applyCfg(value)
    },
    patch(value) {
      this.applyPatch(value)
    }
  },
  created() {
    this.cells = new Map()
    this.scale = 1
    this.tx = 0
    this.ty = 0
    this.w = 0
    this.h = 0
    this.cell = 14
    this.tool = 'brush'
    this.color = '#1F2124'
    this.showGrid = true
    this.showRuler = true
    this.fillMode = 'region'
    this.mirrorX = false
    this.mirrorY = false
    this.rulerTop = 60
    this.rulerLeft = 60
    this.palette = {
      bg: '#FFFFFF',
      dot: '#D9DDE2',
      major: 'rgba(31, 33, 36, 0.16)',
      hole: '#FFFFFF',
      beadStroke: 'rgba(20, 22, 26, 0.12)',
      ruler: '#9AA2AB'
    }
    this.mode = 'idle'
    this.stroke = null
    this.lastPoint = null
    this.pinch = null
    this._patchV = -1
    this._cmdV = 0
    this._drawing = false
    this._dirty = false
    this._centered = false
    this._ready = false
    this._rect = { left: 0, top: 0, width: 0, height: 0 }
    this._lastView = 0
    this._grab = null
    this._grabSet = null
    this._lp = null
    this._lpTimer = null
  },
  mounted() {
    this.measure(0)
  },
  beforeUnmount() {
    this.cancelLongPress()
  },
  methods: {
    // ---------- 尺寸测量 ----------
    applySize(width, height, rect) {
      this._rect = rect
      this.w = width
      this.h = height
      if (!this._centered) {
        this.tx = width / 2
        this.ty = height / 2
        this._centered = true
      }
      if (this.cfg) this.applyCfg(this.cfg)
      if (this.patch) this.applyPatch(this.patch)
      // 尺寸就绪后无条件重绘一次：此前可能因 ctx 未就绪丢掉了 patch 的绘制请求
      this._dirty = true
      this.requestDraw()
      if (!this._ready) {
        this._ready = true
        this.$emit('ready')
      }
    },

    measure(attempt) {
      const query = uni.createSelectorQuery().in(this)
      query
        .select('#' + this.canvasId)
        .fields({ node: true, size: true })
        .exec((res) => {
          const item = res && res[0]
          const node = item && item.node
          if (!node) {
            if (attempt < 8) setTimeout(() => this.measure(attempt + 1), 150)
            return
          }
          const width = item.width > 0 ? item.width : this.stageWidth
          const height = item.height > 0 ? item.height : this.stageHeight
          if (!width || !height) {
            if (attempt < 8) setTimeout(() => this.measure(attempt + 1), 150)
            return
          }
          // 2D 画布需要显式设置像素尺寸，并按设备像素比缩放
          let dpr = 1
          try {
            dpr = uni.getSystemInfoSync().pixelRatio || 1
          } catch (e) {
            dpr = 1
          }
          node.width = Math.round(width * dpr)
          node.height = Math.round(height * dpr)
          this.canvasNode = node
          this.ctx = this.decorateCtx(node.getContext('2d'))
          if (this.ctx) this.ctx.scale(dpr, dpr)
          this.applySize(width, height, { left: 0, top: 0, width, height })
        })
    },

    // 2D 画布用属性赋值，这里补齐旧版 canvas 的 setXxx 写法，绘制逻辑两端共用
    decorateCtx(ctx) {
      if (!ctx) return ctx
      ctx.setFillStyle = (value) => {
        ctx.fillStyle = value
      }
      ctx.setStrokeStyle = (value) => {
        ctx.strokeStyle = value
      }
      ctx.setLineWidth = (value) => {
        ctx.lineWidth = value
      }
      ctx.setGlobalAlpha = (value) => {
        ctx.globalAlpha = value
      }
      ctx.setFontSize = (value) => {
        ctx.font = value + 'px sans-serif'
      }
      ctx.setTextAlign = (value) => {
        ctx.textAlign = value
      }
      ctx.setTextBaseline = (value) => {
        ctx.textBaseline = value
      }
      return ctx
    },

    // ---------- 配置 / 数据 ----------
    applyCfg(cfg) {
      if (!cfg) return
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
      if (cfg.cmd && cfg.cmd.v !== this._cmdV) {
        this._cmdV = cfg.cmd.v
        this.runCommand(cfg.cmd.type)
        return
      }
      this.requestDraw()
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
      if (type === 'zoomin') this.zoomAt({ x: this.w / 2, y: this.h / 2 }, this.scale * 1.3)
      else if (type === 'zoomout') this.zoomAt({ x: this.w / 2, y: this.h / 2 }, this.scale / 1.3)
      else if (type === 'reset') {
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
      this.tx = this.w / 2 - ((minX + maxX) / 2) * this.cell * s
      this.ty = this.h / 2 - ((minY + maxY) / 2) * this.cell * s
      this.requestDraw()
      this.notifyView()
    },

    // ---------- 渲染 ----------
    requestDraw() {
      if (!this.ctx || !this.w) {
        this._dirty = true
        return
      }
      if (this._drawing) {
        this._dirty = true
        return
      }
      this._drawing = true
      setTimeout(() => this.draw(), 0)
    },

    draw() {
      const ctx = this.ctx
      if (!ctx || !this.w) {
        this._drawing = false
        return
      }
      this.paint(ctx)
      this._drawing = false
      if (this._dirty) {
        this._dirty = false
        this.requestDraw()
      }
    },

    paint(ctx) {
      const { w, h, palette } = this
      ctx.setFillStyle(palette.bg)
      ctx.fillRect(0, 0, w, h)
      this.drawGrid(ctx)
      this.drawMirrorAxis(ctx)
      this.drawBeads(ctx)
      this.drawRuler(ctx)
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
        ctx.setFillStyle(palette.dot)
        ctx.beginPath()
        for (let gx = x0; gx <= x1; gx++) {
          const sx = gx * step + tx
          for (let gy = y0; gy <= y1; gy++) {
            ctx.moveTo(sx + r, gy * step + ty)
            ctx.arc(sx, gy * step + ty, r, 0, TAU)
          }
        }
        ctx.fill()
      }

      ctx.setStrokeStyle(palette.major)
      ctx.setLineWidth(1)
      ctx.beginPath()
      const startX = Math.ceil(x0 / 10) * 10
      for (let gx = startX; gx <= x1; gx += 10) {
        const sx = gx * step + tx
        ctx.moveTo(sx, 0)
        ctx.lineTo(sx, h)
      }
      const startY = Math.ceil(y0 / 10) * 10
      for (let gy = startY; gy <= y1; gy += 10) {
        const sy = gy * step + ty
        ctx.moveTo(0, sy)
        ctx.lineTo(w, sy)
      }
      ctx.stroke()
    },

    drawMirrorAxis(ctx) {
      if (!this.mirrorX && !this.mirrorY) return
      ctx.setStrokeStyle('rgba(255, 106, 61, 0.42)')
      ctx.setLineWidth(1)
      const canDash = typeof ctx.setLineDash === 'function'
      if (canDash) ctx.setLineDash([6, 5], 0)
      ctx.beginPath()
      if (this.mirrorX) {
        ctx.moveTo(this.tx, 0)
        ctx.lineTo(this.tx, this.h)
      }
      if (this.mirrorY) {
        ctx.moveTo(0, this.ty)
        ctx.lineTo(this.w, this.ty)
      }
      ctx.stroke()
      if (canDash) ctx.setLineDash([], 0)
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
      const grab = this._grab && (this._grab.dx || this._grab.dy) ? this._grab : null

      ctx.setLineWidth(1)
      ctx.setStrokeStyle(palette.beadStroke)

      this.cells.forEach((item) => {
        if (item.x < minGX || item.x > maxGX || item.y < minGY || item.y > maxGY) return
        if (grab && this._grabSet.has(item.x + ',' + item.y)) return
        this.drawBead(ctx, tx + item.x * step, ty + item.y * step, rw, item.c, detailed)
      })

      if (grab) {
        ctx.setGlobalAlpha(0.9)
        for (let i = 0; i < grab.items.length; i++) {
          const it = grab.items[i]
          this.drawBead(ctx, tx + (it.x + grab.dx) * step, ty + (it.y + grab.dy) * step, rw, it.c, detailed)
        }
        ctx.setGlobalAlpha(1)
      }
    },

    drawBead(ctx, cx, cy, rw, color, detailed) {
      ctx.beginPath()
      ctx.arc(cx, cy, rw, 0, TAU)
      ctx.setFillStyle(color)
      ctx.fill()
      if (!detailed) return
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx - rw * 0.28, cy - rw * 0.3, rw * 0.32, 0, TAU)
      ctx.setFillStyle('rgba(255, 255, 255, 0.26)')
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx, cy, rw * 0.24, 0, TAU)
      ctx.setFillStyle(this.palette.hole)
      ctx.fill()
    },

    drawRuler(ctx) {
      if (!this.showRuler) return
      const step = this.cell * this.scale
      if (step < 9) return
      const { w, h } = this
      ctx.setFontSize(9)
      ctx.setTextBaseline('middle')
      const x0 = Math.ceil(-this.tx / step / 5) * 5
      const x1 = Math.floor((w - this.tx) / step)
      for (let gx = x0; gx <= x1; gx += 5) {
        const sx = this.tx + gx * step
        if (sx < this.rulerLeft || sx > w - 14) continue
        this.drawRulerText(ctx, String(gx), sx, this.rulerTop, 'center')
      }
      const y0 = Math.ceil(-this.ty / step / 5) * 5
      const y1 = Math.floor((h - this.ty) / step)
      for (let gy = y0; gy <= y1; gy += 5) {
        const sy = this.ty + gy * step
        if (sy < this.rulerTop + 14 || sy > h - 22) continue
        this.drawRulerText(ctx, String(gy), this.rulerLeft, sy, 'left')
      }
    },

    drawRulerText(ctx, text, x, y, align) {
      ctx.setTextAlign(align)
      try {
        ctx.setLineWidth(3)
        ctx.setStrokeStyle(this.palette.bg)
        ctx.strokeText(text, x, y)
      } catch (e) {
        // 个别平台不支持文字描边，忽略即可
      }
      ctx.setFillStyle(this.palette.ruler || this.palette.dot)
      ctx.fillText(text, x, y)
    },

    // ---------- 坐标与落豆 ----------
    localPoint(t) {
      if (!t) return { x: 0, y: 0 }
      if (typeof t.x === 'number' && typeof t.y === 'number') return { x: t.x, y: t.y }
      const rect = this._rect || { left: 0, top: 0 }
      const cx = t.clientX !== undefined ? t.clientX : t.pageX
      const cy = t.clientY !== undefined ? t.clientY : t.pageY
      return { x: cx - rect.left, y: cy - rect.top }
    },

    cellAt(p) {
      const step = this.cell * this.scale
      return {
        x: Math.round((p.x - this.tx) / step),
        y: Math.round((p.y - this.ty) / step)
      }
    },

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
        if (this.applyCell(pts[i][0], pts[i][1], color)) {
          changed = true
          // 记录本次笔画的变更，抬手时统一告知页面
          if (this.stroke) this.stroke.push({ x: pts[i][0], y: pts[i][1], c: color == null ? null : color })
        }
      }
      return changed
    },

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
        this.paintAt({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, tool)
      }
    },

    pickAt(p) {
      const cell = this.cellAt(p)
      const item = this.cells.get(cell.x + ',' + cell.y)
      this.$emit('pick', { color: item ? item.c : null })
    },

    fillAt(p) {
      const cell = this.cellAt(p)
      const existed = this.cells.get(cell.x + ',' + cell.y)
      const target = existed ? existed.c : null
      const next = this.color
      if (target === next) return []
      const changes = []

      if (this.fillMode === 'global') {
        if (target == null) {
          this.$emit('hint', { text: '全图替换要点在已有豆子上' })
          return []
        }
        this.cells.forEach((item) => {
          if (item.c === target) changes.push({ x: item.x, y: item.y, c: next })
        })
        return this.applyChanges(changes)
      }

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
      if (items.length) this.$emit('stroke', { items: items })
    },

    commitStroke() {
      if (this.stroke && this.stroke.length) {
        this.$emit('stroke', { items: this.stroke })
      }
      this.stroke = null
      this.mode = 'idle'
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
      this.$emit('pick', { color: lp.color })
    },

    // ---------- 手势 ----------
    onTouchStart(e) {
      const touches = e.touches
      if (!touches || !touches.length) return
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
        if (items.length) this.$emit('stroke', { items: items })
        return
      }
      if (this.tool === 'grab') {
        if (this.startGrab(p)) {
          this.requestDraw()
          return
        }
        this.mode = 'pan'
        this.panStart = p
        this.panBase = { tx: this.tx, ty: this.ty }
        return
      }
      this.mode = 'paint'
      // 同一次手势可能触发多次 touchstart，这里不要重置已记录的笔画
      if (!this.stroke) this.stroke = []
      this.startLongPress(p)
      this.paintAt(p)
      this.requestDraw()
    },

    onTouchMove(e) {
      const touches = e.touches
      if (!touches || !touches.length) return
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
      this.cancelLongPress()
      this._lp = null
      if (this.mode === 'grab') this.commitGrab()
      else if (this.mode === 'paint') this.commitStroke()
      this.mode = 'idle'
      this.stroke = null
      const touches = e && e.touches
      if (touches && touches.length === 1) {
        const p = this.localPoint(touches[0])
        this.mode = 'pan'
        this.panStart = p
        this.panBase = { tx: this.tx, ty: this.ty }
        this.lastPoint = p
      }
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
      if (!this.pinch) return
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

    notifyView() {
      const now = Date.now()
      if (now - this._lastView < 80) return
      this._lastView = now
      this.$emit('view', { scale: this.scale })
    }
  }
}
</script>

<style scoped>
/* 小程序自定义组件的宿主节点没有尺寸，100% 会解析成 0，这里用视口单位铺满 */
.bead-canvas-mp {
  position: fixed;
  left: 0;
  top: 0;
  display: block;
  background-color: #ffffff;
}
</style>
