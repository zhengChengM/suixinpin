<template>
  <view class="page">
    <view class="head" :style="headerStyle">
      <!-- #ifndef MP -->
      <view class="brand">
        <view class="logo">
          <view class="logo-dot" style="background: #ff6a3d"></view>
          <view class="logo-dot" style="background: #ffc531"></view>
          <view class="logo-dot" style="background: #5aa8ea"></view>
          <view class="logo-dot" style="background: #e8557f"></view>
        </view>
        <view class="brand-txt">
          <text class="brand-name">随心拼豆</text>
          <text class="brand-desc">一颗一颗，拼出想要的样子</text>
        </view>
      </view>
      <!-- #endif -->
      <view class="head-pill" :class="{ 'is-on': cloudOn }" @tap="openCloudMenu">
        <view class="ico ico-cloud head-pill-ico"></view>
        <text class="head-pill-txt">{{ cloudOn ? '已连云' : '云同步' }}</text>
      </view>
    </view>

    <scroll-view class="scroll" scroll-y :show-scrollbar="false">
      <view v-if="!trashMode" class="hero" @tap="startNew">
        <view class="hero-mosaic">
          <view
            v-for="(c, i) in heroDots"
            :key="i"
            class="hero-dot"
            :style="c ? { background: c } : {}"
          ></view>
        </view>
        <view class="hero-body">
          <text class="hero-tag">自由创作</text>
          <text class="hero-title">开始新的创作</text>
          <text class="hero-desc">自由取色 · 参考图对照 · 自动保存</text>
          <view class="hero-btn">
            <text class="hero-btn-txt">立即开始</text>
            <view class="ico ico-arrow" style="width: 14px; height: 14px"></view>
          </view>
        </view>
      </view>

      <view class="section-head">
        <text class="section-title">{{ trashMode ? '回收站' : '最近作品' }}</text>
        <view class="section-right">
          <text class="section-count">{{ shownList.length }} 个</text>
          <view
            v-if="trashMode"
            class="section-link section-link--danger"
            :class="{ 'is-dim': !trashList.length }"
            @tap="confirmEmptyTrash"
          >
            清空
          </view>
          <view v-if="!trashMode && list.length" class="section-link" @tap="toggleSelect">
            {{ selectMode ? '取消' : '选择' }}
          </view>
          <view class="section-link" @tap="toggleTrash">{{ trashMode ? '返回作品' : '回收站' }}</view>
        </view>
      </view>

      <template v-if="!trashMode && list.length">
        <view class="search-box">
          <view class="ico ico-search search-ico"></view>
          <input
            class="search-input"
            v-model="query"
            placeholder="搜索作品名"
            confirm-type="search"
          />
          <view v-if="query" class="search-clear" @tap="query = ''">
            <view class="ico ico-close" style="width: 9px; height: 9px"></view>
          </view>
        </view>
        <scroll-view class="sort-row" scroll-x :show-scrollbar="false">
          <view class="sort-inner">
            <view
              v-for="s in sorts"
              :key="s.key"
              class="sort-chip"
              :class="{ 'is-on': sortKey === s.key }"
              @tap="sortKey = s.key"
            >
              {{ s.label }}
            </view>
          </view>
        </scroll-view>
      </template>

      <view v-if="shownList.length" class="works">
        <view
          v-for="p in shownList"
          :key="p.id"
          class="work"
          :class="{ 'is-select': selectMode, 'is-on': isPicked(p.id) }"
          @tap="onWorkTap(p)"
        >
          <view v-if="selectMode" class="pick">
            <view class="pick-dot" :class="{ 'is-on': isPicked(p.id) }">
              <view v-if="isPicked(p.id)" class="pick-tick"></view>
            </view>
          </view>
          <view class="thumb">
            <image v-if="p.cover" class="thumb-img" :src="p.cover" mode="aspectFill" />
            <template v-else>
              <view v-for="(c, i) in thumbCells(p)" :key="i" class="thumb-cell">
                <view v-if="c" class="thumb-dot" :style="{ background: c }"></view>
              </view>
            </template>
          </view>
          <view class="work-info">
            <text class="work-name">{{ p.title }}</text>
            <text class="work-sub">{{ p.beadCount }} 颗豆子 · {{ timeText(p.updatedAt) }}</text>
          </view>
          <view v-if="trashMode" class="work-acts">
            <view class="work-btn" @tap.stop="restore(p)">
              <view class="ico ico-restore" style="width: 15px; height: 15px"></view>
            </view>
            <view class="work-btn" @tap.stop="confirmPurge(p)">
              <view class="ico ico-trash" style="width: 15px; height: 15px"></view>
            </view>
          </view>
          <view v-else-if="!selectMode" class="work-more" @tap.stop="openActions(p)">
            <view class="ico ico-more" style="width: 15px; height: 15px"></view>
          </view>
        </view>
      </view>

      <view v-else class="empty">
        <view class="empty-art">
          <view v-for="(c, i) in emptyDots" :key="i" class="empty-dot">
            <view v-if="c" class="empty-dot-in" :style="{ background: c }"></view>
          </view>
        </view>
        <text class="empty-title">{{ emptyTitle }}</text>
        <text class="empty-desc">{{ emptyDesc }}</text>
      </view>

      <view v-if="trashMode" class="trash-clear" :class="{ 'is-dim': !shownList.length }" @tap="confirmEmptyTrash">
        <view class="ico ico-trash" style="width: 14px; height: 14px"></view>
        <text class="trash-clear-txt">一键清空回收站（{{ trashList.length }}）</text>
      </view>

      <view class="build-tag">
        <text class="build-tag-txt">随心拼豆 · 构建 {{ buildTag }}</text>
      </view>

      <view class="foot-space" :class="{ 'is-select': selectMode }"></view>
    </scroll-view>

    <!-- 多选操作条 -->
    <view class="sel-bar" :class="{ 'is-show': selectMode }">
      <view class="sel-all" @tap="toggleSelectAll">
        <view class="pick-dot" :class="{ 'is-on': allPicked }">
          <view v-if="allPicked" class="pick-tick"></view>
        </view>
        <text class="sel-all-txt">全选</text>
      </view>
      <text class="sel-count">已选 {{ picked.length }} 个</text>
      <view class="sel-btn" :class="{ 'is-dim': !picked.length }" @tap="trashPicked">移入回收站</view>
    </view>

    <!-- 通用输入面板：重命名 / 服务器地址 -->
    <view class="sheet-mask" :class="{ 'is-show': inputOpen }" @tap="closeInput"></view>
    <view class="sheet" :class="{ 'is-show': inputOpen }">
      <view class="sheet-bar"></view>
      <view class="sheet-head">
        <text class="sheet-title">{{ inputTitle }}</text>
      </view>
      <view class="inp-box">
        <input class="inp" v-model="inputValue" :placeholder="inputPlaceholder" />
      </view>
      <view class="inp-actions">
        <view class="inp-btn" @tap="closeInput">取消</view>
        <view class="inp-btn inp-btn--primary" @tap="confirmInput">保存</view>
      </view>
    </view>
  </view>
</template>

<script>
import {
  listProjects,
  listTrashed,
  trashProject,
  trashProjects,
  emptyTrash,
  restoreProject,
  purgeProject,
  renameProject,
  duplicateProject,
  setProjectCover,
  formatTime
} from '@/utils/projects'
import { isCloudOn, setCloudOn, getApiBase, setApiBase, getApiKey, setApiKey, ensureToken, clearToken } from '@/utils/api'
import { pullProjects, removeFromCloud } from '@/utils/cloud'

const SORTS = [
  { key: 'recent', label: '最近编辑' },
  { key: 'created', label: '创建时间' },
  { key: 'beads', label: '豆子数' },
  { key: 'name', label: '名称' }
]

export default {
  data() {
    return {
      list: [],
      trashList: [],
      trashMode: false,
      query: '',
      sortKey: 'recent',
      sorts: SORTS,
      cloudOn: false,
      syncing: false,
      isMp: false,
      selectMode: false,
      picked: [],
      buildTag: '20261212-25',
      headerTop: 0,
      inputOpen: false,
      inputMode: 'rename',
      inputId: '',
      inputTitle: '',
      inputValue: '',
      inputPlaceholder: '',
      heroDots: this.buildHeroDots(),
      emptyDots: this.buildEmptyDots()
    }
  },
  computed: {
    shownList() {
      const src = this.trashMode ? this.trashList : this.list
      const q = this.query.trim().toLowerCase()
      const out = q ? src.filter((p) => (p.title || '').toLowerCase().indexOf(q) >= 0) : src.slice()
      if (this.trashMode) return out
      if (this.sortKey === 'created') out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      else if (this.sortKey === 'beads') out.sort((a, b) => (b.beadCount || 0) - (a.beadCount || 0))
      else if (this.sortKey === 'name') out.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'zh'))
      return out
    },
    emptyTitle() {
      if (this.trashMode) return '回收站是空的'
      if (this.query) return '没有找到作品'
      return '还没有作品'
    },
    emptyDesc() {
      if (this.trashMode) return '删除的作品会先放到这里，可随时恢复'
      if (this.query) return '换个关键词试试，或清空搜索'
      return '点上面的卡片，开始第一幅拼豆'
    },
    headerStyle() {
      return this.isMp ? { paddingTop: this.headerTop + 'px' } : null
    },
    allPicked() {
      return !!this.shownList.length && this.picked.length === this.shownList.length
    }
  },
  created() {
    // #ifdef MP
    this.isMp = true
    this.headerTop = 8
    // #endif
  },
  onShow() {
    this.refresh()
  },
  methods: {
    refresh() {
      this.list = listProjects()
      this.trashList = listTrashed()
      this.cloudOn = isCloudOn()
    },

    toggleTrash() {
      this.trashMode = !this.trashMode
      this.query = ''
      this.exitSelect()
    },

    // ---------- 多选删除 ----------
    toggleSelect() {
      if (this.selectMode) this.exitSelect()
      else this.selectMode = true
    },

    exitSelect() {
      this.selectMode = false
      this.picked = []
    },

    isPicked(id) {
      return this.picked.indexOf(id) >= 0
    },

    togglePick(id) {
      const i = this.picked.indexOf(id)
      if (i >= 0) this.picked.splice(i, 1)
      else this.picked.push(id)
    },

    toggleSelectAll() {
      if (this.allPicked) this.picked = []
      else this.picked = this.shownList.map((p) => p.id)
    },

    trashPicked() {
      if (!this.picked.length) {
        uni.showToast({ title: '先选择作品', icon: 'none', duration: 1200 })
        return
      }
      const count = this.picked.length
      uni.showModal({
        title: '移入回收站',
        content: `已选 ${count} 个作品，移入回收站后可随时恢复，确定继续吗？`,
        confirmText: '移入',
        success: (res) => {
          if (!res.confirm) return
          trashProjects(this.picked.slice())
          this.exitSelect()
          this.refresh()
          uni.showToast({ title: `已移入 ${count} 个`, icon: 'none', duration: 1200 })
        }
      })
    },

    confirmEmptyTrash() {
      const count = this.trashList.length
      if (!count) {
        uni.showToast({ title: '回收站已经是空的', icon: 'none', duration: 1200 })
        return
      }
      uni.showModal({
        title: '清空回收站',
        content: `将彻底删除 ${count} 个作品，删除后无法恢复，确定继续吗？`,
        confirmText: '清空',
        confirmColor: '#E2552A',
        success: (res) => {
          if (!res.confirm) return
          removeFromCloud(this.trashList.map((p) => p.remoteId))
          const removed = emptyTrash()
          this.refresh()
          uni.showToast({ title: `已清空 ${removed} 个`, icon: 'none', duration: 1200 })
        }
      })
    },

    buildHeroDots() {
      const rows = [
        [0, 1, 1, 0, 0, 0, 1, 1],
        [1, 1, 1, 1, 0, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1],
        [0, 1, 1, 1, 1, 1, 1, 0],
        [0, 0, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0]
      ]
      const palette = ['#ffb199', '#ff9a6b', '#ff8a5c', '#ff7a50', '#ff6a45', '#ff5a6e', '#ff4d6d', '#f03e62']
      const out = []
      for (let y = 0; y < rows.length; y++) {
        for (let x = 0; x < rows[y].length; x++) {
          out.push(rows[y][x] ? palette[y] : '')
        }
      }
      return out
    },

    buildEmptyDots() {
      const palette = ['#ffd6c9', '#ffe9b8', '#cfe6fb', '#f6d3de', '', '', '', '']
      const out = []
      for (let i = 0; i < 16; i++) {
        out.push(i % 5 === 3 || i > 11 ? '' : palette[i % palette.length])
      }
      return out
    },

    thumbCells(p) {
      const src = p.preview || []
      const out = new Array(64).fill('')
      for (let i = 0; i < 64 && i < src.length; i++) out[i] = src[i] || ''
      return out
    },

    timeText(ts) {
      return formatTime(ts)
    },

    startNew() {
      uni.navigateTo({ url: '/pages/editor/editor' })
    },

    onWorkTap(p) {
      if (this.selectMode) {
        this.togglePick(p.id)
        return
      }
      if (this.trashMode) return
      uni.navigateTo({ url: '/pages/editor/editor?id=' + p.id })
    },

    openActions(p) {
      const items = ['重命名', '复制作品', '设置封面', '移入回收站']
      uni.showActionSheet({
        itemList: items,
        success: (res) => {
          if (res.tapIndex === 0) this.rename(p)
          else if (res.tapIndex === 1) this.copy(p)
          else if (res.tapIndex === 2) this.chooseCover(p)
          else if (res.tapIndex === 3) this.moveToTrash(p)
        }
      })
    },

    rename(p) {
      this.inputMode = 'rename'
      this.inputId = p.id
      this.inputTitle = '重命名作品'
      this.inputValue = p.title || ''
      this.inputPlaceholder = '输入新的作品名'
      this.inputOpen = true
    },

    closeInput() {
      this.inputOpen = false
    },

    confirmInput() {
      const value = String(this.inputValue || '').trim()
      if (this.inputMode === 'key') {
        setApiKey(value)
        this.inputOpen = false
        uni.showToast({ title: value ? '密钥已保存' : '已清除密钥', icon: 'none', duration: 1200 })
        return
      }
      if (!value) {
        uni.showToast({ title: '内容不能为空', icon: 'none', duration: 1200 })
        return
      }
      if (this.inputMode === 'rename') {
        renameProject(this.inputId, value)
        this.refresh()
      } else {
        setApiBase(value)
        // 服务端变了，旧 token 不再有效
        clearToken()
        uni.showToast({ title: '地址已保存', icon: 'none', duration: 1200 })
      }
      this.inputOpen = false
    },

    copy(p) {
      const meta = duplicateProject(p.id)
      if (!meta) {
        uni.showToast({ title: '复制失败', icon: 'none' })
        return
      }
      this.refresh()
      uni.showToast({ title: '已复制一份', icon: 'none', duration: 1200 })
    },

    chooseCover(p) {
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const path = (res.tempFilePaths && res.tempFilePaths[0]) || ''
          if (!path) return
          setProjectCover(p.id, path)
          this.refresh()
          uni.showToast({ title: '封面已更新', icon: 'none', duration: 1200 })
        }
      })
    },

    moveToTrash(p) {
      trashProject(p.id)
      this.refresh()
      uni.showToast({ title: '已移入回收站', icon: 'none', duration: 1200 })
    },

    restore(p) {
      restoreProject(p.id)
      this.refresh()
      uni.showToast({ title: '已恢复', icon: 'none', duration: 1000 })
    },

    confirmPurge(p) {
      uni.showModal({
        title: '彻底删除',
        content: `「${p.title}」删除后无法恢复，确定继续吗？`,
        confirmText: '删除',
        confirmColor: '#E2552A',
        success: (res) => {
          if (!res.confirm) return
          removeFromCloud([p.remoteId])
          purgeProject(p.id)
          this.refresh()
        }
      })
    },

    // ---------- 云同步 ----------
    openCloudMenu() {
      const items = this.cloudOn
        ? ['从云端拉取作品', '关闭云同步', '服务器地址', '访问密钥']
        : ['开启云同步', '从云端拉取作品', '服务器地址', '访问密钥']
      uni.showActionSheet({
        itemList: items,
        success: (res) => {
          const label = items[res.tapIndex]
          if (label === '开启云同步') {
            if (!getApiBase()) {
              uni.showModal({
                title: '还没设置服务器地址',
                content: '手机的 127.0.0.1 指向手机自己，需要填写后端的公网地址（https 域名）。',
                confirmText: '去设置',
                success: (r) => {
                  if (r.confirm) this.editApiBase()
                }
              })
              return
            }
            ensureToken()
              .then(() => {
                setCloudOn(true)
                this.cloudOn = true
                uni.showToast({ title: '已开启，作品会自动备份', icon: 'none', duration: 1500 })
              })
              .catch((err) => {
                setCloudOn(false)
                this.cloudOn = false
                const msg = (err && (err.errMsg || err.message)) || ''
                uni.showModal({
                  title: '云同步未开启',
                  content: msg
                    ? '登录失败：' + String(msg).slice(0, 60)
                    : '登录失败，请先设置服务器地址与访问密钥',
                  showCancel: false
                })
              })
          } else if (label === '关闭云同步') {
            setCloudOn(false)
            this.cloudOn = false
            uni.showToast({ title: '已关闭云同步', icon: 'none', duration: 1200 })
          } else if (label === '从云端拉取作品') {
            this.syncFromCloud()
          } else if (label === '访问密钥') {
            this.editApiKey()
          } else {
            this.editApiBase()
          }
        }
      })
    },

    async syncFromCloud() {
      if (this.syncing) return
      if (!isCloudOn()) {
        uni.showToast({ title: '先开启云同步', icon: 'none', duration: 1200 })
        return
      }
      this.syncing = true
      uni.showLoading({ title: '同步中…', mask: true })
      const res = await pullProjects()
      uni.hideLoading()
      this.syncing = false
      if (!res.ok) {
        uni.showModal({
          title: '同步失败',
          content: res.msg || '请检查服务器地址与访问密钥',
          showCancel: false
        })
        return
      }
      this.refresh()
      uni.showToast({ title: `已同步 ${res.count} 个作品`, icon: 'none', duration: 1500 })
    },

    editApiBase() {
      this.inputMode = 'base'
      this.inputTitle = '服务器地址'
      this.inputValue = getApiBase()
      // #ifdef MP
      this.inputPlaceholder = 'https://你的服务域名（不要用 127.0.0.1）'
      // #endif
      // #ifndef MP
      this.inputPlaceholder = 'http://127.0.0.1:8000'
      // #endif
      this.inputOpen = true
    },

    editApiKey() {
      this.inputMode = 'key'
      this.inputTitle = '访问密钥'
      this.inputValue = getApiKey()
      this.inputPlaceholder = '留空表示不校验'
      this.inputOpen = true
    }
  }
}
</script>

<style scoped>
.page {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  background-color: var(--bg);
}

.head {
  padding: calc(env(safe-area-inset-top, 0px) + 18px) 18px 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 3px;
  padding: 7px;
}

.logo-dot {
  border-radius: 50%;
}

.brand-txt {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand-name {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.4px;
  color: var(--text-1);
  line-height: 1.1;
}

.brand-desc {
  font-size: 10.5px;
  color: var(--text-3);
  letter-spacing: 0.2px;
}

.head-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: var(--text-2);
  background-color: var(--surface);
  border: 1px solid var(--line);
  padding: 5px 10px;
  border-radius: 999px;
  letter-spacing: 0.3px;
}

.head-pill.is-on {
  color: var(--accent);
  background-color: var(--accent-soft);
  border-color: transparent;
}

.head-pill-ico {
  width: 12px;
  height: 12px;
}

.head-pill-txt {
  font-size: 10px;
  color: inherit;
}

.scroll {
  flex: 1;
  height: 0;
}

.hero {
  position: relative;
  margin: 14px 16px 0;
  padding: 20px 18px;
  border-radius: 22px;
  overflow: hidden;
  background: radial-gradient(120% 130% at 88% 0%, #3b2a22 0%, #1c1d21 52%, #151618 100%);
  box-shadow: var(--shadow-2);
}

.hero-mosaic {
  position: absolute;
  right: 2px;
  bottom: -8px;
  width: 116px;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 5px;
  transform: rotate(-6deg);
  opacity: 0.92;
}

.hero-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background-color: transparent;
}

.hero-body {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.hero-tag {
  font-size: 10px;
  color: #ffb59d;
  background-color: rgba(255, 122, 80, 0.18);
  border: 1px solid rgba(255, 122, 80, 0.28);
  padding: 3px 8px;
  border-radius: 999px;
  margin-bottom: 10px;
}

.hero-title {
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.5px;
  line-height: 1.2;
}

.hero-desc {
  margin-top: 6px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.56);
  letter-spacing: 0.2px;
}

.hero-btn {
  margin-top: 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  background-color: #ffffff;
  color: #1b1c1f;
}

.hero-btn-txt {
  font-size: 12px;
  font-weight: 600;
  color: #1b1c1f;
}

.section-head {
  margin: 22px 18px 10px;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  letter-spacing: 0.3px;
}

.section-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-count {
  font-size: 10.5px;
  color: var(--text-3);
}

.section-link {
  font-size: 10.5px;
  color: var(--accent);
  padding: 3px 9px;
  border-radius: 999px;
  background-color: var(--accent-soft);
}

.section-link--danger {
  color: #e2552a;
  background-color: rgba(226, 85, 42, 0.1);
}

.section-link.is-dim {
  opacity: 0.45;
}

.trash-clear {
  margin: 12px 16px 0;
  padding: 12px 0;
  border-radius: 14px;
  border: 1px solid rgba(226, 85, 42, 0.28);
  background-color: rgba(226, 85, 42, 0.07);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: #e2552a;
}

.trash-clear:active {
  background-color: rgba(226, 85, 42, 0.14);
}

.trash-clear-txt {
  font-size: 12.5px;
  font-weight: 600;
  color: #e2552a;
}

.trash-clear.is-dim {
  opacity: 0.45;
}

.build-tag {
  padding: 18px 0 0;
  display: flex;
  justify-content: center;
}

.build-tag-txt {
  font-size: 10px;
  color: var(--text-3);
  letter-spacing: 0.2px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 16px 10px;
  padding: 0 10px;
  height: 36px;
  border-radius: 13px;
  background-color: var(--surface);
  border: 1px solid var(--line);
}

.search-ico {
  width: 14px;
  height: 14px;
  color: var(--text-3);
}

.search-input {
  flex: 1;
  height: 36px;
  font-size: 12.5px;
  color: var(--text-1);
  background-color: transparent;
}

.search-clear {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  background-color: var(--surface-3);
}

.sort-row {
  width: 100%;
  white-space: nowrap;
  margin-bottom: 10px;
}

.sort-inner {
  display: inline-flex;
  gap: 6px;
  padding: 0 16px;
}

.sort-chip {
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 11px;
  color: var(--text-2);
  background-color: var(--surface);
  border: 1px solid var(--line);
}

.sort-chip.is-on {
  color: #ffffff;
  background-color: var(--accent);
  border-color: var(--accent);
}

.works {
  padding: 0 16px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.work {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 10px;
  border-radius: 16px;
  background-color: var(--surface);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-1);
}

.work:active {
  background-color: var(--surface-2);
}

.work.is-on {
  border-color: var(--accent);
  background-color: var(--accent-soft);
}

.pick {
  display: flex;
  align-items: center;
  padding-left: 2px;
}

.pick-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1.5px solid var(--line-strong);
  background-color: var(--surface);
  display: flex;
  align-items: center;
  justify-content: center;
}

.pick-dot.is-on {
  border-color: var(--accent);
  background-color: var(--accent);
}

.pick-tick {
  width: 9px;
  height: 5px;
  margin-top: -2px;
  border-left: 1.6px solid #ffffff;
  border-bottom: 1.6px solid #ffffff;
  transform: rotate(-45deg);
}

.sel-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px calc(env(safe-area-inset-bottom, 0px) + 10px);
  background-color: var(--surface);
  border-top: 1px solid var(--line);
  box-shadow: 0 -8px 24px rgba(20, 22, 26, 0.1);
  transform: translateY(110%);
  transition: transform 0.24s cubic-bezier(0.3, 0.8, 0.3, 1);
}

.sel-bar.is-show {
  transform: translateY(0);
}

.sel-all {
  display: flex;
  align-items: center;
  gap: 7px;
}

.sel-all-txt {
  font-size: 12px;
  color: var(--text-2);
}

.sel-count {
  flex: 1;
  font-size: 11px;
  color: var(--text-3);
}

.sel-btn {
  padding: 9px 16px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
  color: #ffffff;
  background-color: var(--accent);
}

.sel-btn.is-dim {
  opacity: 0.45;
}

.thumb {
  width: 62px;
  height: 62px;
  flex-shrink: 0;
  padding: 4px;
  border-radius: 13px;
  background-color: var(--surface-2);
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  grid-template-rows: repeat(8, 1fr);
  gap: 1.5px;
  overflow: hidden;
}

.thumb-img {
  width: 100%;
  height: 100%;
  border-radius: 10px;
  display: block;
}

.thumb-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumb-dot {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.work-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.work-name {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.work-sub {
  display: block;
  font-size: 10px;
  color: var(--text-3);
}

.work-more,
.work-btn {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.work-more:active,
.work-btn:active {
  background-color: var(--surface-2);
  color: var(--accent);
}

.work-acts {
  display: flex;
  align-items: center;
  gap: 2px;
}

.empty {
  margin: 4px 16px 0;
  padding: 26px 18px;
  border-radius: 18px;
  border: 1px dashed var(--line-strong);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-art {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
  margin-bottom: 6px;
}

.empty-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background-color: transparent;
}

.empty-dot-in {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  opacity: 0.9;
}

.empty-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.empty-desc {
  font-size: 10.5px;
  color: var(--text-3);
}

.foot-space {
  height: calc(env(safe-area-inset-bottom, 0px) + 26px);
}

.foot-space.is-select {
  height: calc(env(safe-area-inset-bottom, 0px) + 90px);
}

/* 通用输入面板 */
.sheet-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 60;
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
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 61;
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
  padding: 0 4px 10px;
}

.sheet-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-1);
}

.inp-box {
  padding: 0 2px 12px;
}

.inp {
  width: 100%;
  height: 42px;
  padding: 0 12px;
  border-radius: 12px;
  font-size: 13.5px;
  color: var(--text-1);
  background-color: var(--surface-2);
  border: 1px solid var(--line);
}

.inp-actions {
  display: flex;
  gap: 9px;
}

.inp-btn {
  flex: 1;
  padding: 11px 0;
  border-radius: 14px;
  text-align: center;
  font-size: 14px;
  color: var(--text-2);
  background-color: var(--surface-2);
}

.inp-btn--primary {
  color: #ffffff;
  background-color: var(--accent);
}
</style>
