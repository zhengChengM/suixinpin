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

// #ifdef MP
// 抖音云容器客户端：callContainer 不受服务器域名白名单限制
const CLOUD_ENV = 'env-3WhOdhTDS2'
const CLOUD_SERVICE = '1mn1qxr07qk9f'
let cloudClient = null
function getCloud() {
  if (!cloudClient && typeof tt !== 'undefined' && typeof tt.createCloud === 'function') {
    cloudClient = tt.createCloud({ envID: CLOUD_ENV, serviceID: CLOUD_SERVICE })
  }
  return cloudClient
}
// #endif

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
        request('/api/auth/login', {
          method: 'POST',
          body: { code: res.code, device_id: deviceId() },
          auth: false
        })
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
    const onResponse = (statusCode, data) => {
      if (statusCode === 401 && auth && !retried) {
        // token 过期：重新登录后重试一次
        clearToken()
        ensureToken()
          .then(() => request(path, options, true))
          .then(resolve)
          .catch(reject)
        return
      }
      if (statusCode < 200 || statusCode >= 300) {
        // 把服务端返回的 detail 透出来，便于定位（如未配置 AppSecret）
        let detail = ''
        if (data && typeof data === 'object') detail = data.detail || data.message || ''
        if (!detail && typeof data === 'string') detail = data.slice(0, 80)
        reject(new Error(detail ? 'HTTP ' + statusCode + '：' + String(detail).slice(0, 80) : 'HTTP ' + statusCode))
        return
      }
      resolve(statusCode === 204 ? null : data)
    }
    // #ifdef MP
    // 抖音云容器调用：不受服务器域名白名单限制，真机可直接访问
    const cloud = getCloud()
    if (cloud && typeof cloud.callContainer === 'function') {
      cloud.callContainer({
        path,
        init: {
          method: (options.method || 'GET').toUpperCase(),
          header: headers(auth),
          // callContainer 需要传对象，SDK 内部自行序列化
          body: options.method && options.method !== 'GET' ? options.body : undefined,
          // 抖音云容器冷启动较慢，给足超时时间
          timeout: 20000
        },
        success: (res) => {
          let data = res && res.data
          if (typeof data === 'string') {
            try {
              data = JSON.parse(data)
            } catch (e) {
              // 非 JSON 响应保持原样
            }
          }
          onResponse(res && res.statusCode, data)
        },
        fail: (err) => reject(new Error((err && err.errMsg) || '网络异常'))
      })
      return
    }
    // #endif
    uni.request({
      url: getApiBase() + path,
      method: (options.method || 'GET').toUpperCase(),
      header: headers(auth),
      data: options.body === undefined ? undefined : options.body,
      timeout: TIMEOUT,
      success: (res) => onResponse(res.statusCode, res.data),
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
