<template>
  <view class="editor">
    <bead-canvas
      ref="canvas"
      class="canvas"
      :stage-width="stageW"
      :stage-height="stageH"
      :cfg="cfg"
      :patch="patch"
      @stroke="onStroke"
      @pick="onPickColor"
      @view="onViewChange"
      @ready="onCanvasReady"
      @hint="onHint"
    />

    <!-- #ifndef MP -->
    <!-- App 端导出用的离屏画布 -->
    <canvas
      v-if="isUniExport"
      id="pdExportCanvas"
      canvas-id="pdExportCanvas"
      class="export-cv"
      :style="exportCanvasStyle"
    ></canvas>
    <!-- #endif -->

    <!-- #ifdef MP -->
    <!-- 小程序高清导出用 Canvas V2，按原始尺寸绘制后 toDataURL 原图落盘 -->
    <canvas
      v-if="isUniExport"
      id="pdExportCanvas2d"
      type="2d"
      class="export-cv"
      :style="exportHDStyle"
    ></canvas>
    <!-- #endif -->

    <!-- 顶栏 -->
    <view class="top-wrap" :style="headerStyle">
      <view class="topbar">
        <view class="tb-btn" @tap="goBack">
          <view class="ico ico-back"></view>
        </view>
        <view class="tb-info">
          <text class="tb-title">{{ title }}</text>
          <text class="tb-sub">{{ beadCount }} 颗豆子 · {{ saveText }}</text>
        </view>
        <view class="tb-btn" :class="{ 'is-on': settingsOpen }" @tap="openSettings">
          <view class="ico ico-settings"></view>
        </view>
        <view class="tb-btn" :class="{ 'is-on': exportOpen }" @tap="openExport">
          <view class="ico ico-export"></view>
        </view>
        <view class="tb-btn" :class="{ 'is-on': refOpen }" @tap="toggleRef">
          <view class="ico ico-image"></view>
        </view>
      </view>
    </view>

    <!-- 左侧颜色选择 -->
    <view class="rail">
      <scroll-view class="rail-scroll" scroll-y :show-scrollbar="false">
        <view class="rail-inner">
          <template v-for="(c, i) in colors" :key="c.hex">
            <view v-if="i > 0 && c.group !== colors[i - 1].group" class="rail-gap"></view>
            <view class="swatch-item" @tap="pickColor(c)">
              <view
                class="swatch"
                :class="{ 'is-active': color === c.hex }"
                :style="{ background: c.hex }"
              ></view>
              <text class="swatch-code" :class="{ 'is-on': color === c.hex }">{{ c.code }}</text>
            </view>
          </template>
        </view>
      </scroll-view>
      <view class="rail-search" @tap="openColorSheet">
        <view class="ico ico-search" style="width: 13px; height: 13px"></view>
      </view>
      <view class="rail-mask rail-mask--top"></view>
      <view class="rail-mask rail-mask--bottom"></view>
    </view>

    <!-- 右侧缩放 -->
    <view class="zoom-dock">
      <text class="zoom-num">{{ zoomText }}</text>
      <view class="zoom-btn" @tap="canvasCmd('zoomin')">
        <view class="ico ico-plus" style="width: 15px; height: 15px"></view>
      </view>
      <view class="zoom-sep"></view>
      <view class="zoom-btn" @tap="canvasCmd('zoomout')">
        <view class="ico ico-minus" style="width: 15px; height: 15px"></view>
      </view>
      <view class="zoom-sep"></view>
      <view class="zoom-btn" @tap="canvasCmd('fit')">
        <view class="ico ico-fit" style="width: 15px; height: 15px"></view>
      </view>
    </view>

    <!-- 浮动参考图 -->
    <ref-window
      v-if="refOpen"
      :image="refImage"
      :opacity="refOpacity"
      :overlay-on="overlayOn"
      :overlay-adjust="overlayAdjust"
      @close="closeRef"
      @select="onSelectImage"
      @update:opacity="onRefOpacity"
      @toggle-overlay="toggleOverlay"
      @toggle-adjust="toggleAdjust"
    />

    <!-- 操作提示 -->
    <view class="hint" :class="{ 'is-show': showHint }">
      <text class="hint-txt">单指点涂 · 长按吸色 · 双指缩放或移动画布</text>
    </view>

    <!-- 导出面板 -->
    <view class="sheet-mask" :class="{ 'is-show': exportOpen }" @tap="closeExport"></view>
    <view class="sheet" :class="{ 'is-show': exportOpen }">
      <view class="sheet-bar"></view>
      <view class="sheet-head">
        <text class="sheet-title">导出作品</text>
        <text class="sheet-sub">{{ beadCount }} 颗豆子 · 构建 {{ buildTag }}</text>
      </view>
      <view class="exp-item" @tap="runExport('art')">
        <view class="exp-ico">
          <view class="ico ico-beads"></view>
        </view>
        <view class="exp-main">
          <text class="exp-name">成品图</text>
          <text class="exp-desc">高清实物效果图，适合分享或打印</text>
        </view>
        <view class="ico ico-arrow exp-arrow"></view>
      </view>
      <view class="exp-item" @tap="runExport('chart')">
        <view class="exp-ico">
          <view class="ico ico-code"></view>
        </view>
        <view class="exp-main">
          <text class="exp-name">编号图</text>
          <text class="exp-desc">每格标注色号，附色号对照表，照着拼</text>
        </view>
        <view class="ico ico-arrow exp-arrow"></view>
      </view>
      <view class="sheet-cancel" @tap="closeExport">取消</view>
    </view>

    <!-- 画布设置面板 -->
    <view class="sheet-mask" :class="{ 'is-show': settingsOpen }" @tap="closeSettings"></view>
    <view class="sheet sheet--stack" :class="{ 'is-show': settingsOpen }">
      <view class="sheet-bar"></view>
      <view class="sheet-head">
        <text class="sheet-title">画布设置</text>
        <text class="sheet-sub">对称与标尺让复刻更容易</text>
      </view>
      <view class="set-row" @tap="toggleGrid">
        <view class="set-left">
          <view class="ico ico-grid set-ico"></view>
          <text class="set-name">显示网格</text>
        </view>
        <view class="mini-switch" :class="{ 'is-on': showGrid }">
          <view class="mini-knob"></view>
        </view>
      </view>
      <view class="set-row" @tap="toggleRuler">
        <view class="set-left">
          <view class="ico ico-ruler set-ico"></view>
          <text class="set-name">坐标标尺</text>
        </view>
        <view class="mini-switch" :class="{ 'is-on': showRuler }">
          <view class="mini-knob"></view>
        </view>
      </view>
      <view class="set-block">
        <view class="set-left">
          <view class="ico ico-mirror set-ico"></view>
          <text class="set-name">镜像对称</text>
        </view>
        <view class="chips">
          <view
            v-for="m in mirrorOptions"
            :key="m.key"
            class="chip"
            :class="{ 'is-on': mirrorKey === m.key }"
            @tap="setMirror(m.key)"
          >
            {{ m.label }}
          </view>
        </view>
      </view>
      <view class="set-block">
        <view class="set-left">
          <view class="ico ico-fill set-ico"></view>
          <text class="set-name">油漆桶范围</text>
        </view>
        <view class="chips">
          <view class="chip" :class="{ 'is-on': fillMode === 'region' }" @tap="setFillMode('region')">
            连通区域
          </view>
          <view class="chip" :class="{ 'is-on': fillMode === 'global' }" @tap="setFillMode('global')">
            全图同色
          </view>
        </view>
      </view>
      <view class="sheet-cancel" @tap="closeSettings">完成</view>
    </view>

    <!-- 色号搜索 / 色系筛选 -->
    <view class="sheet-mask" :class="{ 'is-show': colorOpen }" @tap="closeColor"></view>
    <view class="sheet sheet--stack sheet--color" :class="{ 'is-show': colorOpen }">
      <view class="sheet-bar"></view>
      <view class="sheet-head">
        <text class="sheet-title">找颜色</text>
        <text class="sheet-sub">{{ filteredColors.length }} 色可选</text>
      </view>
      <view class="cs-search">
        <view class="ico ico-search cs-search-ico"></view>
        <input
          class="cs-input"
          v-model="colorQuery"
          placeholder="搜色号或名称，如 R03、樱花"
          confirm-type="search"
        />
        <view v-if="colorQuery" class="cs-clear" @tap="colorQuery = ''">
          <view class="ico ico-close" style="width: 10px; height: 10px"></view>
        </view>
      </view>
      <scroll-view class="cs-groups" scroll-x :show-scrollbar="false">
        <view class="cs-group-row">
          <view
            v-for="g in colorGroups"
            :key="g"
            class="chip"
            :class="{ 'is-on': colorGroup === g }"
            @tap="colorGroup = g"
          >
            {{ g }}
          </view>
        </view>
      </scroll-view>
      <scroll-view class="cs-list" scroll-y :show-scrollbar="false">
        <view v-if="filteredColors.length" class="cs-grid">
          <view
            v-for="c in filteredColors"
            :key="c.hex"
            class="cs-item"
            :class="{ 'is-on': color === c.hex }"
            @tap="pickColorFromSheet(c)"
          >
            <view class="cs-swatch" :style="{ background: c.hex }"></view>
            <text class="cs-code">{{ c.code }}</text>
            <text class="cs-name">{{ c.name }}</text>
          </view>
        </view>
        <view v-else class="cs-empty">
          <text class="cs-empty-txt">没有匹配的颜色，换个关键词试试</text>
        </view>
      </scroll-view>
    </view>

    <!-- 底部工具坞 -->
    <view class="dock">
      <view
        v-for="t in tools"
        :key="t.key"
        class="dock-item"
        :class="{ 'is-active': tool === t.key }"
        @tap="selectTool(t.key)"
      >
        <view class="ico" :class="'ico-' + t.key"></view>
        <text class="dock-txt">{{ t.label }}</text>
      </view>
      <view class="dock-sep"></view>
      <view class="dock-item" :class="{ 'is-dim': !canUndo }" @tap="undo">
        <view class="ico ico-undo"></view>
        <text class="dock-txt">撤销</text>
      </view>
      <view class="dock-item" :class="{ 'is-dim': !canRedo }" @tap="redo">
        <view class="ico ico-redo"></view>
        <text class="dock-txt">重做</text>
      </view>
    </view>
  </view>
</template>

<script>
// #ifdef MP
// 小程序端没有 renderjs，使用基于小程序 canvas 的绘制组件
import BeadCanvas from '@/components/bead-canvas-mp/bead-canvas-mp.vue'
// #endif
// #ifndef MP
import BeadCanvas from '@/components/bead-canvas/bead-canvas.vue'
// #endif
import RefWindow from '@/components/ref-window/ref-window.vue'
import { BEAD_COLORS, DEFAULT_COLOR } from '@/utils/palette'
import { CANVAS_PALETTES, detectTheme } from '@/utils/theme'
import { getProject, createProject, saveProject } from '@/utils/projects'
import { pushProject, uploadReference } from '@/utils/cloud'
import {
  buildScene,
  paintSceneDom,
  downloadCanvas,
  exportFileName,
  renderToUniCanvas,
  renderToCanvasHD,
  saveToAlbum
} from '@/utils/export'

// 小程序端页面实例在不同生命周期/事件回调之间不是同一个对象，实例上的非响应式属性会被重建。
// 点位、撤销栈这类数据放到模块级，按作品 id 复用，避免「进入作品后数据变空」。
const PAGE_STATE = new Map()

function stateOf(key) {
  let state = PAGE_STATE.get(key)
  if (!state) {
    state = { cells: new Map(), undo: [], redo: [] }
    PAGE_STATE.set(key, state)
  }
  return state
}

const TOOLS = [
  { key: 'brush', label: '画笔' },  { key: 'fill', label: '填充' },
  { key: 'eraser', label: '橡皮' },
  { key: 'picker', label: '吸管' },
  { key: 'grab', label: '拖豆' },
  { key: 'move', label: '平移' }
]

const MIRROR_OPTIONS = [
  { key: 'none', label: '关闭' },
  { key: 'x', label: '左右' },
  { key: 'y', label: '上下' },
  { key: 'both', label: '双轴' }
]

const COLOR_GROUPS = ['全部', '灰阶', '大地', '红粉', '橙黄', '绿色', '蓝色', '紫色']

export default {
  components: {
    BeadCanvas,
    RefWindow
  },
  data() {
    return {
      colors: BEAD_COLORS,
      tools: TOOLS,
      mirrorOptions: MIRROR_OPTIONS,
      colorGroups: COLOR_GROUPS,
      projectId: '',
      title: '未命名作品',
      beadCount: 0,
      stageW: 0,
      stageH: 0,
      tool: 'brush',
      color: DEFAULT_COLOR,
      showGrid: true,
      showRuler: true,
      mirrorX: false,
      mirrorY: false,
      fillMode: 'region',
      settingsOpen: false,
      colorOpen: false,
      colorQuery: '',
      colorGroup: '全部',
      cfg: {
        tool: 'brush',
        color: DEFAULT_COLOR,
        showGrid: true,
        showRuler: true,
        fillMode: 'region',
        mirror: { x: false, y: false },
        theme: CANVAS_PALETTES.light
      },
      patch: { v: 0, reset: true, ops: [] },
      patchV: 0,
      cmdV: 0,
      zoomText: '100%',
      canUndo: false,
      canRedo: false,
      saveText: '已保存',
      theme: 'light',
      refOpen: true,
      refImage: '',
      refOpacity: 0.82,
      overlayOn: false,
      overlayAdjust: false,
      showHint: true,
      exportOpen: false,
      exporting: false,
      isApp: typeof plus !== 'undefined',
      isMp: false,
      buildTag: '20261212-18',
      headerTop: 0,
      exportW: 0,
      exportH: 0,
      export2dW: 0,
      export2dH: 0
    }
  },
  computed: {
    // 非 H5 端统一用 uni canvas 导出（App / 小程序）
    isUniExport() {
      return this.isApp || this.isMp
    },
    headerStyle() {
      return this.isMp ? { paddingTop: this.headerTop + 'px' } : null
    },
    // 高清导出画布（Canvas V2）：留在屏幕内但不可见，保证离屏绘制真实生效
    exportHDStyle() {
      const base = 'width:' + this.export2dW + 'px;height:' + this.export2dH + 'px;'
      return base + 'position:fixed;left:0;top:0;opacity:0.01;pointer-events:none;'
    },
    exportCanvasStyle() {
      return 'width:' + this.exportW + 'px;height:' + this.exportH + 'px;'
    },
    mirrorKey() {
      if (this.mirrorX && this.mirrorY) return 'both'
      if (this.mirrorX) return 'x'
      if (this.mirrorY) return 'y'
      return 'none'
    },
    filteredColors() {
      const q = this.colorQuery.trim().toUpperCase()
      const group = this.colorGroup
      return BEAD_COLORS.filter((c) => {
        if (group !== '全部' && c.group !== group) return false
        if (!q) return true
        return (
          (c.code || '').toUpperCase().indexOf(q) >= 0 ||
          c.name.indexOf(q) >= 0 ||
          c.hex.toUpperCase().indexOf(q) >= 0
        )
      })
    }
  },
  created() {
    this.bindState()
    this._saveTimer = null
    this.theme = detectTheme()
    let statusBar = 0
    try {
      const sys = uni.getSystemInfoSync()
      statusBar = sys.statusBarHeight || 0
      // 小程序 canvas 需要明确的像素尺寸，铺满整个窗口
      this.stageW = sys.windowWidth || 0
      this.stageH = sys.windowHeight || 0
    } catch (e) {
      statusBar = 0
    }
    this.rulerTop = statusBar + 60

    // #ifdef MP
    this.isMp = true
    // 小程序使用标准导航栏，页面内容已在导航栏下方
    this.headerTop = 8
    // #endif

    if (typeof window !== 'undefined') {
      this._bridge = (name, payload) => this.dispatch(name, payload)
      window.__pdBridge = this._bridge
    }
  },
  onLoad(options) {
    this.openProject((options && options.id) || this.routeId())
  },
  onShow() {
    // 小程序端 onLoad 可能拿不到 query，这里按路由参数再取一次
    if (!this.projectId) {
      const id = this.routeId()
      if (id) this.openProject(id)
    }
  },
  onReady() {
    // 首屏渲染后补一次同步，确保打开已有作品时点位能回显
    this.syncAll()
    setTimeout(() => {
      this.callCanvas('applyCfg', this.cfg)
      this.callCanvas('applyPatch', this.patch)
    }, 150)
  },
  mounted() {
    this._hintTimer = setTimeout(() => {
      this.showHint = false
    }, 4200)

    if (typeof window !== 'undefined' && window.matchMedia) {
      this._mql = window.matchMedia('(prefers-color-scheme: dark)')
      this._onScheme = (e) => {
        this.theme = e.matches ? 'dark' : 'light'
        this.pushCfg()
      }
      if (this._mql.addEventListener) this._mql.addEventListener('change', this._onScheme)
      else if (this._mql.addListener) this._mql.addListener(this._onScheme)
    }
  },
  onShow() {
    // 页面重新展示时恢复事件桥，避免从其它页面返回后画布事件丢失
    if (typeof window !== 'undefined' && this._bridge) {
      window.__pdBridge = this._bridge
    }
  },
  onHide() {
    this.saveNow()
  },
  onUnload() {
    if (this._saveTimer) clearTimeout(this._saveTimer)
    if (this._hintTimer) clearTimeout(this._hintTimer)
    if (this._cloudTimer) clearTimeout(this._cloudTimer)
    this.saveNow()
    if (this._mql) {
      if (this._mql.removeEventListener) this._mql.removeEventListener('change', this._onScheme)
      else if (this._mql.removeListener) this._mql.removeListener(this._onScheme)
    }
    if (typeof window !== 'undefined' && window.__pdBridge === this._bridge) {
      delete window.__pdBridge
    }
  },
  methods: {
    // ---------- 画布事件 ----------
    dispatch(name, payload) {
      if (name === 'onStroke') this.onStroke(payload)
      else if (name === 'onPickColor') this.onPickColor(payload)
      else if (name === 'onViewChange') this.onViewChange(payload)
      else if (name === 'onCanvasReady') this.onCanvasReady(payload)
      else if (name === 'onHint') this.onHint(payload)
    },

    // 小程序自定义组件事件会把载荷放在 detail 里，H5 直接传对象，这里统一
    payloadOf(raw) {
      return raw && raw.detail ? raw.detail : raw
    },

    onHint(raw) {
      const payload = this.payloadOf(raw)
      if (payload && payload.text) {
        uni.showToast({ title: payload.text, icon: 'none', duration: 1500 })
      }
    },

    onStroke(raw) {
      this.bindState()
      const payload = this.payloadOf(raw)
      const items = payload && payload.items
      if (!items || !items.length) return
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        const key = it.x + ',' + it.y
        if (it.c == null) this.cellsMap.delete(key)
        else this.cellsMap.set(key, it.c)
      }
      this.undoStack.push(items)
      if (this.undoStack.length > 80) this.undoStack.shift()
      this.redoStack.length = 0
      this.beadCount = this.cellsMap.size
      this.canUndo = this.undoStack.length > 0
      this.canRedo = false
      this.saveText = '保存中…'
      this.scheduleSave()
    },

    onPickColor(raw) {
      const payload = this.payloadOf(raw)
      const color = payload && payload.color
      if (!color) {
        uni.showToast({ title: '这里还没有豆子', icon: 'none', duration: 900 })
        return
      }
      this.color = color
      this.tool = 'brush'
      this.pushCfg()
    },

    onViewChange(raw) {
      const payload = this.payloadOf(raw)
      const scale = (payload && payload.scale) || 1
      this.zoomText = Math.round(scale * 100) + '%'
    },

    onCanvasReady() {
      this.syncAll()
    },

    // ---------- 向画布下发配置与数据 ----------
    routeId() {
      try {
        const pages = getCurrentPages()
        const cur = pages[pages.length - 1]
        const opt = (cur && (cur.options || (cur.$page && cur.$page.options))) || {}
        return opt.id || ''
      } catch (e) {
        return ''
      }
    },

    // 每次都从模块级状态取回点位/撤销栈
    bindState() {
      const state = stateOf(this.projectId || 'draft')
      this.cellsMap = state.cells
      this.undoStack = state.undo
      this.redoStack = state.redo
      return state
    },

    // 打开已有作品：载入点位并同步到画布
    openProject(id) {
      if (!id || this.projectId) return
      // 先记下 id：即使读取失败也不会被当成新作品
      this.projectId = id
      this.bindState()
      const project = getProject(id)
      if (!project) return
      try {
        this.title = project.title || '未命名作品'
        if (/^https?:/i.test(project.referenceImage || '')) this.refImage = project.referenceImage
        const cells = project.cells || []
        this.cellsMap.clear()
        for (let i = 0; i < cells.length; i++) {
          const item = cells[i]
          this.cellsMap.set(item[0] + ',' + item[1], item[2])
        }
        this.beadCount = this.cellsMap.size
      } catch (e) {
        this.saveText = 'ERR ' + String((e && e.message) || e).slice(0, 30)
      }
      this.syncAll()
      this.$nextTick(() => {
        this.callCanvas('applyCfg', this.cfg)
        this.callCanvas('applyPatch', this.patch)
      })
    },

    callCanvas(method, arg) {
      const canvas = this.$refs.canvas
      if (canvas && typeof canvas[method] === 'function') {
        canvas[method](arg)
        return true
      }
      return false
    },

    syncAll() {
      this.bindState()
      this.pushCfg()
      this.pushScene()
    },

    pushCfg(cmdType) {
      const config = {
        tool: this.tool,
        color: this.color,
        showGrid: this.showGrid,
        showRuler: this.showRuler,
        rulerInset: { top: this.rulerTop, left: 62 },
        fillMode: this.fillMode,
        mirror: { x: this.mirrorX, y: this.mirrorY },
        theme: CANVAS_PALETTES[this.theme] || CANVAS_PALETTES.light,
        overlay: {
          src: this.refImage,
          on: this.overlayOn && !!this.refImage,
          adjust: this.overlayAdjust,
          opacity: this.refOpacity
        }
      }
      if (cmdType) {
        this.cmdV += 1
        config.cmd = { v: this.cmdV, type: cmdType }
      }
      this.cfg = config
      // H5 的 renderjs 与组件同实例，直接调用；App 端由 :change:cfg 下发
      if (!this.callCanvas('applyCfg', config)) {
        this.$nextTick(() => this.callCanvas('applyCfg', config))
      }
    },

    pushScene() {
      this.bindState()
      const ops = []
      const entries =
        this.cellsMap && typeof this.cellsMap.entries === 'function'
          ? Array.from(this.cellsMap.entries())
          : []
      for (let i = 0; i < entries.length; i++) {
        const key = String(entries[i][0])
        const color = entries[i][1]
        const idx = key.indexOf(',')
        ops.push([Number(key.slice(0, idx)), Number(key.slice(idx + 1)), color])
      }
      this.patchV += 1
      this.pushPatch({ v: this.patchV, reset: true, ops })
    },

    pushOps(ops) {
      this.patchV += 1
      this.pushPatch({ v: this.patchV, reset: false, ops })
    },

    pushPatch(patch) {
      this.patch = patch
      if (!this.callCanvas('applyPatch', patch)) {
        this.$nextTick(() => this.callCanvas('applyPatch', patch))
      }
    },

    // ---------- 界面操作 ----------
    selectTool(key) {
      this.tool = key
      this.pushCfg()
    },

    pickColor(c) {
      this.color = c.hex
      // 只有当前工具无法上色时才切回画笔，填充/橡皮可以继续使用
      if (this.tool === 'picker' || this.tool === 'grab' || this.tool === 'move') this.tool = 'brush'
      this.pushCfg()
    },

    pickColorFromSheet(c) {
      this.pickColor(c)
      this.colorOpen = false
    },

    // ---------- 画布设置 ----------
    openSettings() {
      this.colorOpen = false
      this.settingsOpen = true
    },

    closeSettings() {
      this.settingsOpen = false
    },

    toggleGrid() {
      this.showGrid = !this.showGrid
      this.pushCfg()
    },

    toggleRuler() {
      this.showRuler = !this.showRuler
      this.pushCfg()
    },

    setMirror(key) {
      this.mirrorX = key === 'x' || key === 'both'
      this.mirrorY = key === 'y' || key === 'both'
      this.pushCfg()
      if (key === 'none') return
      uni.showToast({ title: '镜像已开启，注意画布中的对称轴', icon: 'none', duration: 1400 })
    },

    setFillMode(mode) {
      this.fillMode = mode
      this.pushCfg()
    },

    // ---------- 色号搜索 ----------
    openColorSheet() {
      this.settingsOpen = false
      this.colorOpen = true
    },

    closeColor() {
      this.colorOpen = false
    },

    canvasCmd(type) {
      this.pushCfg(type)
    },

    toggleRef() {
      this.refOpen = !this.refOpen
      if (!this.refOpen && this.overlayAdjust) {
        this.overlayAdjust = false
        this.pushCfg()
      }
    },

    closeRef() {
      this.refOpen = false
      if (this.overlayAdjust) {
        this.overlayAdjust = false
        this.pushCfg()
      }
    },

    // ---------- 参考图铺图 ----------
    toggleOverlay() {
      if (!this.refImage) {
        uni.showToast({ title: '先上传参考图', icon: 'none', duration: 1200 })
        return
      }
      this.overlayOn = !this.overlayOn
      if (!this.overlayOn) this.overlayAdjust = false
      this.pushCfg()
      if (this.overlayOn) {
        uni.showToast({ title: '参考图已铺到画布', icon: 'none', duration: 1200 })
      }
    },

    toggleAdjust() {
      if (!this.overlayOn) return
      this.overlayAdjust = !this.overlayAdjust
      this.pushCfg()
      if (this.overlayAdjust) {
        uni.showToast({ title: '拖动移动 · 双指缩放参考图', icon: 'none', duration: 1600 })
      }
    },

    onRefOpacity(value) {
      this.refOpacity = value
      this.pushCfg()
    },

    // ---------- 导出 ----------
    openExport() {
      this.bindState()
      if (!this.cellsMap.size) {
        uni.showToast({ title: '先画几颗豆子吧', icon: 'none', duration: 1200 })
        return
      }
      this.exportOpen = true
    },

    closeExport() {
      this.exportOpen = false
    },

    async runExport(kind) {
      this.bindState()
      if (this.exporting) return
      this.exporting = true
      uni.showLoading({ title: '生成中…', mask: true })
      try {
        const cells = []
        this.cellsMap.forEach((color, key) => {
          const idx = key.indexOf(',')
          cells.push([Number(key.slice(0, idx)), Number(key.slice(idx + 1)), color])
        })
        if (this.isUniExport) {
          // 小程序：Canvas V2 离屏按原始尺寸绘制，toDataURL 原图直存，不做任何缩放
          if (this.isMp) {
            const scene = buildScene(kind, cells, {
              title: this.title,
              maxSize: 4000,
              cellCap: 200
            })
            this.export2dW = scene.width
            this.export2dH = scene.height
            await this.$nextTick()
            await new Promise((resolve) => setTimeout(resolve, 150))
            const res = await renderToCanvasHD(scene, 'pdExportCanvas2d')
            await saveToAlbum(res.path)
            uni.hideLoading()
            this.exportOpen = false
            uni.showModal({
              title: '导出成功',
              content: `${res.width}×${res.height} · 构建 ${this.buildTag}`,
              showCancel: false,
              confirmText: '好'
            })
            return
          }
          // App：离屏 uni canvas 绘制后保存到相册
          const scene = buildScene(kind, cells, { title: this.title, maxSize: 1600 })
          this.exportW = scene.width
          this.exportH = scene.height
          await this.$nextTick()
          await new Promise((resolve) => setTimeout(resolve, 150))
          const path = await renderToUniCanvas(scene, 'pdExportCanvas', this)
          await saveToAlbum(path)
          uni.hideLoading()
          this.exportOpen = false
          uni.showToast({ title: '已保存到相册', icon: 'none', duration: 1800 })
        } else {
          // H5：离屏 DOM canvas 生成后触发下载
          const scene = buildScene(kind, cells, { title: this.title, maxSize: 3600 })
          const canvas = paintSceneDom(scene)
          const ok = await downloadCanvas(
            canvas,
            exportFileName(kind === 'art' ? '成品图' : '编号图', this.title)
          )
          uni.hideLoading()
          if (ok) {
            this.exportOpen = false
            uni.showToast({ title: '已生成，请在下载中查看', icon: 'none', duration: 1600 })
          } else {
            uni.showToast({ title: '当前端暂不支持导出', icon: 'none', duration: 1600 })
          }
        }
      } catch (e) {
        uni.hideLoading()
        const msg = (e && (e.errMsg || e.message)) || ''
        if (msg.indexOf('api scope is not declared') >= 0) {
          // 抖音：隐私协议里没有声明相册权限，任何保存调用都会被拒绝
          uni.showModal({
            title: '相册保存未开通',
            content:
              '小程序隐私协议中未声明相册权限，需要在抖音开放平台配置隐私协议并声明「相册（写入）」后重新发布。\n\n' +
              msg,
            showCancel: false,
            confirmText: '知道了'
          })
        } else if (msg.indexOf('privacy') >= 0) {
          // 抖音隐私协议未授权时会直接拒绝保存
          uni.showModal({
            title: '未授权保存相册',
            content: String(msg) + '\n\n请在小程序右上角「…」→「设置」中允许访问相册后重试。',
            showCancel: false,
            confirmText: '知道了'
          })
        } else if (
          msg.indexOf('auth') >= 0 ||
          msg.indexOf('deny') >= 0 ||
          msg.indexOf('authorize') >= 0
        ) {
          uni.showModal({
            title: '需要相册权限',
            content: '请在系统设置中允许「随心拼豆」访问相册后重试',
            confirmText: '去设置',
            success: (res) => {
              if (res.confirm && typeof uni.openAppAuthorizeSetting === 'function') {
                uni.openAppAuthorizeSetting({})
              }
            }
          })
        } else {
          uni.showModal({
            title: '导出失败',
            content: msg || '请稍后重试',
            showCancel: false,
            confirmText: '知道了'
          })
        }
      } finally {
        this.exporting = false
      }
    },

    onSelectImage(path) {
      this.refImage = path
      this.refOpen = true
      this.pushCfg()
      uni.showToast({ title: '参考图已就位', icon: 'none', duration: 900 })
      uploadReference(path).then((url) => {
        if (!url) return
        this.refImage = url
        this.pushCfg()
        this.saveNow()
        uni.showToast({ title: '参考图已同步到云端', icon: 'none', duration: 1200 })
      })
    },

    undo() {
      this.bindState()
      const items = this.undoStack.pop()
      if (!items) return
      const ops = []
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i]
        const key = it.x + ',' + it.y
        if (it.prev == null) this.cellsMap.delete(key)
        else this.cellsMap.set(key, it.prev)
        ops.push([it.x, it.y, it.prev == null ? null : it.prev])
      }
      this.redoStack.push(items)
      this.pushOps(ops)
      this.afterHistoryChange()
    },

    redo() {
      this.bindState()
      const items = this.redoStack.pop()
      if (!items) return
      const ops = []
      for (let i = 0; i < items.length; i++) {
        const it = items[i]
        const key = it.x + ',' + it.y
        if (it.c == null) this.cellsMap.delete(key)
        else this.cellsMap.set(key, it.c)
        ops.push([it.x, it.y, it.c == null ? null : it.c])
      }
      this.undoStack.push(items)
      this.pushOps(ops)
      this.afterHistoryChange()
    },

    afterHistoryChange() {
      this.beadCount = this.cellsMap.size
      this.canUndo = this.undoStack.length > 0
      this.canRedo = this.redoStack.length > 0
      this.saveText = '保存中…'
      this.scheduleSave()
    },

    // ---------- 保存 ----------
    scheduleSave() {
      if (this._saveTimer) clearTimeout(this._saveTimer)
      this._saveTimer = setTimeout(() => {
        this._saveTimer = null
        this.saveNow()
      }, 500)
    },

    saveNow() {
      const state = this.bindState()
      if (!this.cellsMap.size && !this.projectId) {
        this.saveText = '已保存'
        return
      }
      // 保护已有作品：本次没有任何点位时不覆盖旧数据（避免读取失败后把作品清空）
      if (this.projectId && !this.cellsMap.size) {
        const prev = getProject(this.projectId)
        if (prev && Array.isArray(prev.cells) && prev.cells.length) {
          this.saveText = '已保存'
          return
        }
      }
      if (!this.projectId) {
        const meta = createProject(this.title)
        this.projectId = meta.id
        // 新建作品后把当前草稿状态挂到作品 id 上，避免后续读取时变成空数据
        PAGE_STATE.set(meta.id, state)
        this.bindState()
      }
      const cells = []
      this.cellsMap.forEach((color, key) => {
        const idx = key.indexOf(',')
        cells.push([Number(key.slice(0, idx)), Number(key.slice(idx + 1)), color])
      })
      saveProject({
        id: this.projectId,
        title: this.title,
        cells,
        referenceImage: /^https?:/i.test(this.refImage) ? this.refImage : ''
      })
      this.saveText = '已保存'
      this.scheduleCloud()
    },

    // 云同步开启时，把作品延后推到后端，避免频繁请求
    scheduleCloud() {
      if (this._cloudTimer) clearTimeout(this._cloudTimer)
      this._cloudTimer = setTimeout(() => {
        this._cloudTimer = null
        pushProject(this.projectId)
      }, 1200)
    },

    goBack() {
      this.saveNow()
      const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
      if (pages.length > 1) uni.navigateBack()
      else uni.reLaunch({ url: '/pages/index/index' })
    }
  }
}
</script>

<style scoped>
.editor {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  overflow: hidden;
  background-color: var(--bg);
}

.canvas {
  /* 小程序自定义组件宿主必须给尺寸，否则内部 canvas 布局为 0、也收不到触摸 */
  position: fixed;
  left: 0;
  top: 0;
  width: 100vw;
  height: 100vh;
  z-index: 1;
}

.export-cv {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 1;
  opacity: 0;
  pointer-events: none;
}

/* 顶栏 */
.top-wrap {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  z-index: 20;
  padding: calc(env(safe-area-inset-top, 0px) + 8px) 10px 0;
  pointer-events: none;
}

.topbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 16px;
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
  pointer-events: auto;
}

.tb-btn {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  background-color: var(--surface-2);
  transition: background-color 0.18s ease, color 0.18s ease;
}

.tb-btn:active {
  background-color: var(--surface-3);
}

.tb-btn.is-on {
  color: var(--accent);
  background-color: var(--accent-soft);
}

.tb-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.tb-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tb-sub {
  display: block;
  font-size: 10px;
  color: var(--text-3);
}

/* 左侧色板 */
.rail {
  position: absolute;
  left: 10px;
  top: calc(env(safe-area-inset-top, 0px) + 78px);
  bottom: calc(env(safe-area-inset-bottom, 0px) + 88px);
  width: 46px;
  z-index: 20;
  border-radius: 23px;
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
  overflow: hidden;
  padding: 6px 0;
}

.rail-scroll {
  height: 100%;
  width: 100%;
}

.rail-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 40px 0 16px;
}

.rail-search {
  position: absolute;
  left: 50%;
  top: 4px;
  z-index: 3;
  transform: translateX(-50%);
  width: 34px;
  height: 30px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
}

.rail-search:active {
  background-color: var(--accent-soft);
}

.swatch-item {
  width: 40px;
  height: 42px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.rail-gap {
  width: 20px;
  height: 1px;
  margin: 1px 0;
  background-color: var(--line);
  flex-shrink: 0;
}

.swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1px solid rgba(20, 22, 26, 0.1);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.swatch.is-active {
  transform: scale(1.06);
  box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--accent);
}

.swatch-code {
  margin-top: 6px;
  font-size: 8px;
  line-height: 1;
  letter-spacing: -0.2px;
  color: var(--text-3);
}

.swatch-code.is-on {
  color: var(--accent);
  font-weight: 600;
}

.rail-mask {
  position: absolute;
  left: 0;
  right: 0;
  height: 16px;
  pointer-events: none;
  background-color: var(--surface);
}

.rail-mask--top {
  top: 0;
  -webkit-mask-image: linear-gradient(to bottom, #000 35%, transparent);
  mask-image: linear-gradient(to bottom, #000 35%, transparent);
}

.rail-mask--bottom {
  bottom: 0;
  -webkit-mask-image: linear-gradient(to top, #000 35%, transparent);
  mask-image: linear-gradient(to top, #000 35%, transparent);
}

/* 缩放控制 */
.zoom-dock {
  position: absolute;
  right: 10px;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 92px);
  z-index: 20;
  width: 38px;
  padding: 5px 0 6px;
  border-radius: 19px;
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.zoom-num {
  font-size: 8px;
  color: var(--text-3);
  padding: 1px 0 4px;
  line-height: 1;
}

.zoom-btn {
  width: 30px;
  height: 28px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
}

.zoom-btn:active {
  background-color: var(--surface-2);
}

.zoom-sep {
  width: 16px;
  height: 1px;
  background-color: var(--line);
}

/* 工具坞 */
.dock {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(env(safe-area-inset-bottom, 0px) + 14px);
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 6px 7px;
  border-radius: 20px;
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-2);
}

.dock-item {
  width: 40px;
  padding: 5px 0 4px;
  border-radius: 13px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  color: var(--text-2);
  transition: background-color 0.18s ease, color 0.18s ease;
}

.dock-item:active {
  background-color: var(--surface-2);
}

.dock-item.is-active {
  color: var(--accent);
  background-color: var(--accent-soft);
}

.dock-item.is-dim {
  opacity: 0.32;
}

.dock-txt {
  font-size: 9px;
  line-height: 1;
  letter-spacing: 0.2px;
}

.dock-sep {
  width: 1px;
  height: 26px;
  margin: 0 3px;
  background-color: var(--line);
  flex-shrink: 0;
}

/* 提示 */
/* 导出面板 */
.sheet-mask {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 38;
  background-color: rgba(18, 20, 23, 0.34);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.22s ease, visibility 0.22s ease;
}

.sheet-mask.is-show {
  opacity: 1;
  visibility: visible;
}

.sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 39;
  padding: 8px 14px calc(env(safe-area-inset-bottom, 0px) + 14px);
  border-radius: 22px 22px 0 0;
  background-color: var(--surface);
  border-top: 1px solid var(--line);
  box-shadow: 0 -8px 30px rgba(20, 22, 26, 0.14);
  transform: translateY(102%);
  transition: transform 0.26s cubic-bezier(0.3, 0.8, 0.3, 1);
}

.sheet.is-show {
  transform: translateY(0);
}

.sheet-bar {
  width: 38px;
  height: 4px;
  margin: 2px auto 10px;
  border-radius: 2px;
  background-color: var(--surface-3);
}

.sheet-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 0 4px 10px;
}

.sheet-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-1);
}

.sheet-sub {
  font-size: 12px;
  color: var(--text-3);
}

.exp-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  margin-bottom: 10px;
  border-radius: 16px;
  background-color: var(--surface-2);
  border: 1px solid var(--line);
}

.exp-item:active {
  background-color: var(--surface-3);
}

.exp-ico {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background-color: var(--accent-soft);
}

.exp-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.exp-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.exp-desc {
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--text-3);
}

.exp-arrow {
  width: 16px;
  height: 16px;
  color: var(--text-3);
}

.sheet-cancel {
  margin-top: 2px;
  padding: 11px 0;
  border-radius: 14px;
  text-align: center;
  font-size: 14px;
  color: var(--text-2);
  background-color: var(--surface-2);
}

/* 设置面板与色号面板叠在导出面板之上 */
.sheet--stack {
  z-index: 41;
}

.set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 12px;
  margin-bottom: 8px;
  border-radius: 14px;
  background-color: var(--surface-2);
}

.set-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.set-ico {
  width: 16px;
  height: 16px;
  color: var(--accent);
}

.set-name {
  font-size: 13px;
  color: var(--text-1);
}

.mini-switch {
  position: relative;
  width: 40px;
  height: 23px;
  border-radius: 999px;
  background-color: var(--surface-3);
  transition: background-color 0.18s ease;
}

.mini-switch.is-on {
  background-color: var(--accent);
}

.mini-knob {
  position: absolute;
  left: 2px;
  top: 2px;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background-color: #ffffff;
  box-shadow: 0 1px 3px rgba(20, 22, 26, 0.24);
  transition: transform 0.18s ease;
}

.mini-switch.is-on .mini-knob {
  transform: translateX(17px);
}

.set-block {
  padding: 11px 12px;
  margin-bottom: 8px;
  border-radius: 14px;
  background-color: var(--surface-2);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}

.chip {
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--text-2);
  background-color: var(--surface);
  border: 1px solid var(--line);
}

.chip.is-on {
  color: #ffffff;
  background-color: var(--accent);
  border-color: var(--accent);
}

/* 色号搜索 */
.cs-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 2px 8px;
  padding: 0 10px;
  height: 38px;
  border-radius: 12px;
  background-color: var(--surface-2);
  border: 1px solid var(--line);
}

.cs-search-ico {
  width: 14px;
  height: 14px;
  color: var(--text-3);
}

.cs-input {
  flex: 1;
  height: 38px;
  font-size: 13px;
  color: var(--text-1);
  background-color: transparent;
}

.cs-clear {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  background-color: var(--surface-3);
}

.cs-groups {
  width: 100%;
  white-space: nowrap;
  margin-bottom: 8px;
}

.cs-group-row {
  display: inline-flex;
  gap: 6px;
  padding: 2px;
}

.cs-list {
  height: 38vh;
}

.cs-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding: 2px 2px 12px;
}

.cs-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 9px 4px;
  border-radius: 13px;
  background-color: var(--surface-2);
  border: 1px solid transparent;
}

.cs-item.is-on {
  border-color: var(--accent);
  background-color: var(--accent-soft);
}

.cs-swatch {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(20, 22, 26, 0.1);
}

.cs-code {
  font-size: 10px;
  font-weight: 600;
  color: var(--text-2);
}

.cs-name {
  font-size: 9px;
  color: var(--text-3);
}

.cs-empty {
  padding: 28px 0;
  text-align: center;
}

.cs-empty-txt {
  font-size: 11px;
  color: var(--text-3);
}

.hint {
  position: absolute;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 94px);
  z-index: 25;
  transform: translate(-50%, 8px);
  padding: 7px 14px;
  border-radius: 999px;
  background-color: rgba(24, 25, 28, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.1);
  opacity: 0;
  transition: opacity 0.3s ease, transform 0.3s ease;
  pointer-events: none;
  white-space: nowrap;
}

.hint.is-show {
  opacity: 1;
  transform: translate(-50%, 0);
}

.hint-txt {
  font-size: 10.5px;
  color: #ffffff;
  letter-spacing: 0.3px;
  white-space: nowrap;
}
</style>
