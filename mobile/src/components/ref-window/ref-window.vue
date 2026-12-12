<template>
  <view class="ref-win" :style="winStyle">
    <view
      class="ref-head"
      @touchstart.stop="startDrag"
      @touchmove.stop="onTouchMove"
      @touchend.stop="endDrag"
      @touchcancel="endDrag"
      @mousedown="startMouseDrag"
    >
      <view class="ref-grip"></view>
      <text class="ref-title">参考图</text>
      <!-- #ifndef MP -->
      <view
        class="ref-mini"
        :class="{ 'is-on': overlayOn }"
        @tap.stop="$emit('toggle-overlay')"
      >
        <view class="ico ico-overlay" style="width: 13px; height: 13px"></view>
      </view>
      <!-- #endif -->
      <view class="ref-mini" @tap.stop="choose">
        <view class="ico ico-image" style="width: 13px; height: 13px"></view>
      </view>
      <view class="ref-close" @tap.stop="$emit('close')">
        <view class="ico ico-close" style="width: 11px; height: 11px"></view>
      </view>
    </view>

    <view class="ref-body">
      <image
        v-if="image"
        class="ref-img"
        :src="image"
        mode="aspectFit"
        :style="{ opacity: opacity }"
      />
      <view v-else class="ref-empty" @tap.stop="choose">
        <view class="ref-plus">+</view>
        <text class="ref-empty-txt">上传参考图</text>
      </view>
      <view
        class="ref-resizer"
        @touchstart.stop="startResize"
        @touchmove.stop="onTouchMove"
        @touchend.stop="endDrag"
        @mousedown="startMouseResize"
      ></view>
    </view>

    <view class="ref-foot">
      <text class="ref-opacity-label">透明</text>
      <slider
        class="ref-slider"
        :value="opacity * 100"
        activeColor="#FF6A3D"
        backgroundColor="rgba(120, 128, 140, 0.24)"
        block-color="#FFFFFF"
        :block-size="12"
        @changing="onOpacity"
        @change="onOpacity"
      />
      <text class="ref-opacity-num">{{ Math.round(opacity * 100) }}%</text>
    </view>

    <view v-if="overlayOn && image" class="ref-adjust">
      <text class="ref-adjust-txt">{{ overlayAdjust ? '拖动移动 · 双指缩放' : '已铺到画布' }}</text>
      <view
        class="ref-adjust-btn"
        :class="{ 'is-on': overlayAdjust }"
        @tap.stop="$emit('toggle-adjust')"
      >
        {{ overlayAdjust ? '完成' : '调整' }}
      </view>
    </view>
  </view>
</template>

<script>
export default {
  name: 'RefWindow',
  props: {
    image: {
      type: String,
      default: ''
    },
    opacity: {
      type: Number,
      default: 0.85
    },
    overlayOn: {
      type: Boolean,
      default: false
    },
    overlayAdjust: {
      type: Boolean,
      default: false
    }
  },
  emits: ['close', 'select', 'update:opacity', 'toggle-overlay', 'toggle-adjust'],
  data() {
    return {
      rect: { x: 0, y: 0, w: 152, h: 198 },
      drag: null
    }
  },
  computed: {
    winStyle() {
      const r = this.rect
      return {
        left: r.x + 'px',
        top: r.y + 'px',
        width: r.w + 'px',
        height: r.h + 'px'
      }
    }
  },
  created() {
    const info = uni.getSystemInfoSync()
    const vw = info.windowWidth || 375
    const vh = info.windowHeight || 667
    this.viewport = { w: vw, h: vh }
    this.rect = {
      x: Math.max(10, vw - 152 - 12),
      y: 88,
      w: 152,
      h: 198
    }
  },
  beforeUnmount() {
    this.detachMouse()
  },
  methods: {
    startDrag(e) {
      const t = e.touches && e.touches[0]
      if (!t) return
      this.drag = {
        mode: 'move',
        sx: t.clientX,
        sy: t.clientY,
        ox: this.rect.x,
        oy: this.rect.y,
        ow: this.rect.w,
        oh: this.rect.h
      }
    },
    startResize(e) {
      const t = e.touches && e.touches[0]
      if (!t) return
      this.drag = {
        mode: 'resize',
        sx: t.clientX,
        sy: t.clientY,
        ox: this.rect.x,
        oy: this.rect.y,
        ow: this.rect.w,
        oh: this.rect.h
      }
    },
    onTouchMove(e) {
      const t = e.touches && e.touches[0]
      if (!t || !this.drag) return
      this.applyMove(t.clientX - this.drag.sx, t.clientY - this.drag.sy)
    },
    applyMove(dx, dy) {
      const d = this.drag
      if (!d) return
      const vp = this.viewport
      if (d.mode === 'move') {
        const x = Math.min(Math.max(8, d.ox + dx), Math.max(8, vp.w - d.ow - 8))
        const y = Math.min(Math.max(60, d.oy + dy), Math.max(60, vp.h - d.oh - 92))
        this.rect = { ...this.rect, x, y }
      } else {
        const w = Math.min(Math.max(116, d.ow + dx), Math.min(300, vp.w - d.ox - 10))
        const h = Math.min(Math.max(136, d.oh + dy), Math.min(380, vp.h - d.oy - 96))
        this.rect = { ...this.rect, w, h }
      }
    },
    endDrag() {
      this.drag = null
    },
    startMouseDrag(e) {
      this.startMouse(e, 'move')
    },
    startMouseResize(e) {
      this.startMouse(e, 'resize')
    },
    startMouse(e, mode) {
      this.drag = {
        mode,
        sx: e.clientX,
        sy: e.clientY,
        ox: this.rect.x,
        oy: this.rect.y,
        ow: this.rect.w,
        oh: this.rect.h
      }
      if (typeof window === 'undefined') return
      this._mouseMove = (ev) => this.applyMove(ev.clientX - this.drag.sx, ev.clientY - this.drag.sy)
      this._mouseUp = () => this.detachMouse()
      window.addEventListener('mousemove', this._mouseMove)
      window.addEventListener('mouseup', this._mouseUp)
    },
    detachMouse() {
      this.drag = null
      if (typeof window === 'undefined') return
      if (this._mouseMove) window.removeEventListener('mousemove', this._mouseMove)
      if (this._mouseUp) window.removeEventListener('mouseup', this._mouseUp)
      this._mouseMove = null
      this._mouseUp = null
    },
    onOpacity(e) {
      const value = e && e.detail ? e.detail.value : 85
      this.$emit('update:opacity', value / 100)
    },
    choose() {
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const path = (res.tempFilePaths && res.tempFilePaths[0]) || ''
          if (path) this.$emit('select', path)
        }
      })
    }
  }
}
</script>

<style scoped>
.ref-win {
  position: fixed;
  z-index: 40;
  display: flex;
  flex-direction: column;
  background-color: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--shadow-2);
  overflow: hidden;
}

.ref-head {
  height: 32px;
  display: flex;
  align-items: center;
  padding: 0 6px 0 9px;
  gap: 5px;
  touch-action: none;
  cursor: move;
}

.ref-grip {
  width: 12px;
  height: 10px;
  background-image: radial-gradient(circle, var(--text-3) 1px, transparent 1.2px);
  background-size: 5px 5px;
  opacity: 0.85;
}

.ref-title {
  flex: 1;
  font-size: 10.5px;
  color: var(--text-2);
  letter-spacing: 0.2px;
}

.ref-mini,
.ref-close {
  width: 20px;
  height: 20px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  background-color: var(--surface-2);
}

.ref-mini:active,
.ref-close:active {
  background-color: var(--surface-3);
}

.ref-mini.is-on {
  color: var(--accent);
  background-color: var(--accent-soft);
}

.ref-adjust {
  height: 28px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px 4px;
}

.ref-adjust-txt {
  flex: 1;
  min-width: 0;
  font-size: 9px;
  color: var(--text-3);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ref-adjust-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 10px;
  color: var(--text-2);
  background-color: var(--surface-2);
}

.ref-adjust-btn.is-on {
  color: #ffffff;
  background-color: var(--accent);
}

.ref-body {
  position: relative;
  flex: 1;
  margin: 0 8px;
  border-radius: 10px;
  overflow: hidden;
  background-color: var(--surface-2);
  background-image: linear-gradient(
      45deg,
      var(--surface-3) 25%,
      transparent 25%,
      transparent 75%,
      var(--surface-3) 75%
    ),
    linear-gradient(
      45deg,
      var(--surface-3) 25%,
      transparent 25%,
      transparent 75%,
      var(--surface-3) 75%
    );
  background-size: 14px 14px;
  background-position: 0 0, 7px 7px;
}

.ref-img {
  width: 100%;
  height: 100%;
  display: block;
}

.ref-empty {
  position: absolute;
  left: 6px;
  right: 6px;
  top: 6px;
  bottom: 6px;
  border: 1px dashed var(--line-strong);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  background-color: var(--surface-2);
}

.ref-plus {
  font-size: 20px;
  line-height: 1;
  color: var(--text-3);
  font-weight: 300;
}

.ref-empty-txt {
  font-size: 10px;
  color: var(--text-3);
}

.ref-resizer {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 24px;
  height: 24px;
  z-index: 3;
  touch-action: none;
  cursor: nwse-resize;
}

.ref-resizer::after {
  content: '';
  position: absolute;
  right: 5px;
  bottom: 5px;
  width: 7px;
  height: 7px;
  border-right: 1.5px solid var(--text-3);
  border-bottom: 1.5px solid var(--text-3);
  border-bottom-right-radius: 2px;
  opacity: 0.9;
}

.ref-foot {
  height: 32px;
  display: flex;
  align-items: center;
  padding: 0 8px;
}

.ref-opacity-label {
  font-size: 9px;
  color: var(--text-3);
  flex-shrink: 0;
}

.ref-slider {
  flex: 1;
  margin: 0 2px;
}

.ref-opacity-num {
  font-size: 9px;
  color: var(--text-3);
  width: 30px;
  text-align: right;
  flex-shrink: 0;
}
</style>
