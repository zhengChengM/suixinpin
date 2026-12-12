// 后端接口封装：统一用 uni.request / uni.uploadFile，H5、App、抖音小程序通用
const BASE_KEY = 'pd:apiBase'
const CLOUD_KEY = 'pd:cloud'
const API_KEY_KEY = 'pd:apiKey'
const DEFAULT_BASE = 'http://127.0.0.1:8000'
const TIMEOUT = 8000

export function getApiBase() {
  try {
    return uni.getStorageSync(BASE_KEY) || DEFAULT_BASE
  } catch (e) {
    return DEFAULT_BASE
  }
}

export function setApiBase(url) {
  const value = String(url || '').trim().replace(/\/+$/, '')
  try {
    if (value) uni.setStorageSync(BASE_KEY, value)
    else uni.removeStorageSync(BASE_KEY)
  } catch (e) {
    // ignore
  }
}

export function isCloudOn() {
  try {
    return !!uni.getStorageSync(CLOUD_KEY)
  } catch (e) {
    return false
  }
}

// 服务端配置了 API_KEY 时，客户端需携带同样的值
export function getApiKey() {
  try {
    return uni.getStorageSync(API_KEY_KEY) || ''
  } catch (e) {
    return ''
  }
}

export function setApiKey(key) {
  const value = String(key || '').trim()
  try {
    if (value) uni.setStorageSync(API_KEY_KEY, value)
    else uni.removeStorageSync(API_KEY_KEY)
  } catch (e) {
    // ignore
  }
}

function authHeader() {
  const key = getApiKey()
  return key ? { 'X-API-Key': key } : {}
}

export function setCloudOn(on) {
  try {
    uni.setStorageSync(CLOUD_KEY, on ? 1 : 0)
  } catch (e) {
    // ignore
  }
}

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: getApiBase() + path,
      method: (options.method || 'GET').toUpperCase(),
      header: { 'Content-Type': 'application/json', ...authHeader() },
      data: options.body === undefined ? undefined : options.body,
      timeout: TIMEOUT,
      success: (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error('HTTP ' + res.statusCode))
          return
        }
        resolve(res.statusCode === 204 ? null : res.data)
      },
      fail: (err) => reject(new Error((err && err.errMsg) || '网络异常'))
    })
  })
}

export function health() {
  return request('/api/health')
}

export function listRemote() {
  return request('/api/projects')
}

export function getRemote(id) {
  return request('/api/projects/' + id)
}

export function createRemote(payload) {
  return request('/api/projects', { method: 'POST', body: payload })
}

export function updateRemote(id, payload) {
  return request('/api/projects/' + id, { method: 'PATCH', body: payload })
}

export function deleteRemote(id) {
  return request('/api/projects/' + id, { method: 'DELETE' })
}

// 参考图上传，返回可直接访问的完整地址
export function uploadImage(filePath) {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: getApiBase() + '/api/uploads',
      filePath: filePath,
      name: 'file',
      header: authHeader(),
      success: (res) => {
        try {
          const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
          if (data && data.url) resolve(getApiBase() + data.url)
          else reject(new Error('上传失败'))
        } catch (e) {
          reject(e)
        }
      },
      fail: reject
    })
  })
}
