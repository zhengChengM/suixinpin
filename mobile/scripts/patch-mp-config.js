// 构建后补齐抖音小程序 project.config.json 中真机加载必需的字段
// 缺失 miniprogramRoot 时，真机会报「小程序加载失败」，而模拟器不受影响
const fs = require('fs')
const path = require('path')

const file = path.resolve(__dirname, '../dist/build/mp-toutiao/project.config.json')

if (!fs.existsSync(file)) {
  console.log('[patch-mp-config] 未找到构建产物，跳过：' + file)
  process.exit(0)
}

let config
try {
  config = JSON.parse(fs.readFileSync(file, 'utf8'))
} catch (err) {
  console.error('[patch-mp-config] 解析 project.config.json 失败：' + err.message)
  process.exit(1)
}

const before = JSON.stringify(config)
config.miniprogramRoot = config.miniprogramRoot || './'
config.compileType = config.compileType || 'miniprogram'

if (JSON.stringify(config) !== before) {
  fs.writeFileSync(file, JSON.stringify(config))
  console.log('[patch-mp-config] 已补齐 miniprogramRoot / compileType')
} else {
  console.log('[patch-mp-config] 配置已完整，无需修改')
}

// 打开抖音隐私协议校验，否则保存相册等隐私接口会直接失败
const appJsonFile = path.resolve(__dirname, '../dist/build/mp-toutiao/app.json')
if (!fs.existsSync(appJsonFile)) {
  console.log('[patch-mp-config] 未找到 app.json，跳过隐私开关')
  process.exit(0)
}

let appJson
try {
  appJson = JSON.parse(fs.readFileSync(appJsonFile, 'utf8'))
} catch (err) {
  console.error('[patch-mp-config] 解析 app.json 失败：' + err.message)
  process.exit(1)
}

if (appJson.usePrivacyCheck !== true) {
  appJson.usePrivacyCheck = true
  fs.writeFileSync(appJsonFile, JSON.stringify(appJson))
  console.log('[patch-mp-config] 已开启 app.json usePrivacyCheck')
}
