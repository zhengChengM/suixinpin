// 云同步：把本地作品推到后端，或从后端拉回本地
import { isCloudOn, ensureToken, listRemote, getRemote, createRemote, updateRemote, uploadImage } from './api'
import {
  getProject,
  getProjectMeta,
  createProject,
  saveProject,
  setProjectRemoteId,
  listProjects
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
  let count = 0
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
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
