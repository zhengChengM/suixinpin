// 后端接口封装：统一用 uni.request / uni.uploadFile，H5、App、抖音小程序通用
const BASE_KEY = 'pd:apiBase'
const CLOUD_KEY = 'pd:cloud'
const API_KEY_KEY = 'pd:apiKey'
const TOKEN_KEY = 'pd:token'
const DEVICE_KEY = 'pd:device'
// 小程序端手机无法访问 127.0.0.1，默认走抖音云部署的线上地址
let DEFAULT_BASE = 'http://127.0.0.1:8000'
// #ifdef MP
DEFAULT_BASE = 'https://1mn1qxr07qk9f-env-3WhOdhTDS2.service.douyincloud.run'
// #endif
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
    // 只有配置了服务器地址才算真正开启
    return !!uni.getStorageSync(CLOUD_KEY) && !!getApiBase()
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

export function setCloudOn(on) {
  try {
    uni.setStorageSync(CLOUD_KEY, on ? 1 : 0)
  } catch (e) {
    // ignore
  }
}

// ---------- 登录态 ----------
export function getToken() {
  try {
    return uni.getStorageSync(TOKEN_KEY) || ''
  } catch (e) {
    return ''
  }
}

function setToken(token) {
  try {
    uni.setStorageSync(TOKEN_KEY, token || '')
  } catch (e) {
    // ignore
  }
}

export function clearToken() {
  try {
    uni.removeStorageSync(TOKEN_KEY)
  } catch (e) {
    // ignore
  }
}

function deviceId() {
  try {
    let value = uni.getStorageSync(DEVICE_KEY)
    if (!value) {
      value = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
      uni.setStorageSync(DEVICE_KEY, value)
    }
    return value
  } catch (e) {
    return 'd' + Date.now().toString(36)
  }
}

function headers(auth = true) {
  const head = { 'Content-Type': 'application/json' }
  const key = getApiKey()
  if (key) head['X-API-Key'] = key
  const token = getToken()
  if (auth && token) head.Authorization = 'Bearer ' + token
  return head
}

export function login() {
  return new Promise((resolve, reject) => {
    // #ifdef MP
    uni.login({
      provider: 'toutiao',
      success: (res) => {
        if (!res || !res.code) {
          reject(new Error('获取登录凭证失败'))
          return
        }
        request('/api/auth/login', { method: 'POST', body: { code: res.code }, auth: false })
          .then((data) => {
            setToken(data.token)
            resolve(data)
          })
          .catch(reject)
      },
      fail: () => reject(new Error('抖音登录失败'))
    })
    // #endif
    // #ifndef MP
    request('/api/auth/anonymous', { method: 'POST', body: { device_id: deviceId() }, auth: false })
      .then((data) => {
        setToken(data.token)
        resolve(data)
      })
      .catch(reject)
    // #endif
  })
}

export async function ensureToken() {
  const token = getToken()
  if (token) return token
  const data = await login()
  return data.token
}

function request(path, options = {}, retried = false) {
  const auth = options.auth !== false
  return new Promise((resolve, reject) => {
    uni.request({
      url: getApiBase() + path,
      method: (options.method || 'GET').toUpperCase(),
      header: headers(auth),
      data: options.body === undefined ? undefined : options.body,
      timeout: TIMEOUT,
      success: (res) => {
        if (res.statusCode === 401 && auth && !retried) {
          // token 过期：重新登录后重试一次
          clearToken()
          ensureToken()
            .then(() => request(path, options, true))
            .then(resolve)
            .catch(reject)
          return
        }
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
  return request('/api/health', { auth: false })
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
  return ensureToken().then(
    () =>
      new Promise((resolve, reject) => {
        uni.uploadFile({
          url: getApiBase() + '/api/uploads',
          filePath: filePath,
          name: 'file',
          header: headers(true),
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
  )
}
