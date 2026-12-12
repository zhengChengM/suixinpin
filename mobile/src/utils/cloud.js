// 云同步：把本地作品推到后端，或从后端拉回本地
import { isCloudOn, ensureToken, listRemote, getRemote, createRemote, updateRemote, uploadImage, deleteRemote } from './api'
import {
  getProject,
  getProjectMeta,
  createProject,
  saveProject,
  setProjectRemoteId,
  listProjects,
  listAllIndex
} from './projects'

function toBeads(cells) {
  return (cells || []).map((c) => [c[0], c[1], c[2]])
}

function errText(e) {
  if (!e) return '未知错误'
  const msg = e.errMsg || e.message || e.detail || String(e)
  return String(msg).slice(0, 90)
}

export async function pushProject(id) {
  if (!isCloudOn() || !id) return false
  const project = getProject(id)
  const meta = getProjectMeta(id)
  if (!project || !meta) return false
  const payload = {
    title: project.title,
    beads: toBeads(project.cells),
    reference_image: /^https?:/i.test(project.referenceImage || '') ? project.referenceImage : ''
  }
  try {
    await ensureToken()
    if (meta.remoteId) await updateRemote(meta.remoteId, payload)
    else {
      const remote = await createRemote(payload)
      if (remote && remote.id) setProjectRemoteId(id, remote.id)
    }
    return true
  } catch (e) {
    return false
  }
}

export async function pullProjects() {
  if (!isCloudOn()) return { ok: false, count: 0, reason: 'off', msg: '云同步未开启' }
  try {
    await ensureToken()
  } catch (e) {
    return { ok: false, count: 0, reason: 'auth', msg: errText(e) }
  }
  let list = []
  try {
    list = await listRemote()
  } catch (e) {
    return { ok: false, count: 0, reason: 'network', msg: errText(e) }
  }
  const localList = listProjects()
  const remoteIdMap = new Map()
  for (let i = 0; i < localList.length; i++) {
    if (localList[i].remoteId) remoteIdMap.set(String(localList[i].remoteId), localList[i].id)
  }
  // 回收站里的作品也要参与匹配：本地已经删掉的，再次拉取时不能又跑出来一份
  const trashedRemote = new Set()
  const trashedTitles = new Set()
  const all = listAllIndex()
  for (let i = 0; i < all.length; i++) {
    const meta = all[i]
    if (!meta || !meta.deletedAt) continue
    if (meta.remoteId) trashedRemote.add(String(meta.remoteId))
    trashedTitles.add(String(meta.title || ''))
  }
  let count = 0
  const seenTitle = new Set()
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    const remoteId = String(item.id)
    const remoteTitle = String(item.title || '')
    // 本地已移入回收站：以本地为准，不再拉回来
    if (trashedRemote.has(remoteId)) continue
    // 同名作品已在回收站里（早期数据没有 remoteId）：同样不拉回来
    if (remoteTitle && trashedTitles.has(remoteTitle)) continue
    // 云端本身就有多条同名副本时只取第一条，避免一次拉出多份
    if (remoteTitle && seenTitle.has(remoteTitle)) continue
    if (remoteTitle) seenTitle.add(remoteTitle)
    try {
      const detail = await getRemote(item.id)
      const localId = remoteIdMap.get(String(item.id))
      if (localId) {
        // 本地改动更新时以本地为准，避免拉取覆盖未上传的编辑
        const meta = getProjectMeta(localId)
        const remoteTime = Date.parse(item.updated_at || '') || 0
        if (meta && remoteTime && meta.updatedAt > remoteTime + 1000) continue
        saveProject({ id: localId, title: detail.title, cells: detail.beads })
      } else {
        const meta = createProject(detail.title)
        saveProject({ id: meta.id, title: detail.title, cells: detail.beads })
        setProjectRemoteId(meta.id, item.id)
      }
      count++
    } catch (e) {
      // 单个作品失败不影响其它作品
    }
  }
  return { ok: true, count: count }
}

// 参考图上传到后端，失败时回退本地路径
export async function uploadReference(filePath) {
  if (!isCloudOn() || !filePath) return ''
  try {
    return await uploadImage(filePath)
  } catch (e) {
    return ''
  }
}

// 彻底删除时同步删掉云端副本，避免下次拉取又冒出来
export async function removeFromCloud(remoteIds) {
  const ids = (remoteIds || []).filter(Boolean)
  if (!isCloudOn() || !ids.length) return
  try {
    await ensureToken()
  } catch (e) {
    return
  }
  for (let i = 0; i < ids.length; i++) {
    try {
      await deleteRemote(ids[i])
    } catch (e) {
      // 单个失败不影响其它
    }
  }
}
