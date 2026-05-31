// cloudfunctions/generateImage/index.js
// 阿里云百炼 DashScope Z-Image-Turbo 文生图
// 环境变量: imagemaker_apikey (DASHSCOPE_API_KEY)
const cloud = require('wx-server-sdk')
const https = require('https')
const { URL } = require('url')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const API_KEY = process.env.imagemaker_apikey || ''

function httpsPost(url, body, timeout) {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const payload = JSON.stringify(body)
    const opts = {
      hostname: u.hostname, port: 443, path: u.pathname,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
      timeout,
    }
    const req = https.request(opts, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data) }) }
        catch (_) { resolve({ status: res.statusCode, data: null, raw: data }) }
      })
    })
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')) })
    req.on('error', (err) => reject(err))
    req.write(payload)
    req.end()
  })
}

/** 下载图片 Buffer */
function downloadImage(imageUrl) {
  return new Promise((resolve) => {
    const u = new URL(imageUrl)
    https.get({
      hostname: u.hostname, path: u.pathname + u.search, timeout: 20000,
    }, (res) => {
      const chunks = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => resolve(Buffer.concat(chunks)))
      res.on('error', () => resolve(null))
    }).on('error', () => resolve(null))
      .on('timeout', function () { this.destroy(); resolve(null) })
  })
}

exports.main = async (event) => {
  const { prompt, size } = event

  if (!prompt || !prompt.trim()) return { code: -1, msg: '提示词不能为空' }
  if (!API_KEY) return { code: -1, msg: 'API Key 未配置' }

  const blocked = ['暴力', '色情', '血腥', '武器', '毒品', 'nude', 'porn', 'violence']
  if (blocked.some(w => prompt.includes(w))) {
    return { code: -1, msg: '提示词包含违规内容，请修改' }
  }

  try {
    // 1. 调用 DashScope 生图
    const res = await httpsPost(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
      {
        model: 'z-image-turbo',
        input: { messages: [{ role: 'user', content: [{ text: prompt.trim() }] }] },
        parameters: { size: (size || '1024*1024').replace(/x/gi, '*') },
      },
      28000,
    )

    if (res.status >= 400) {
      const msg = (res.data && (res.data.message || res.data.code)) || ''
      return { code: -1, msg: `生图失败 (${res.status})：${msg}`.slice(0, 120) }
    }

    const imageUrl = res.data?.output?.choices?.[0]?.message?.content?.[0]?.image
    if (!imageUrl) {
      return { code: -1, msg: '生图返回为空' }
    }

    // 2. 下载图片到云存储（绕过 1MB 响应限制）
    const buf = await downloadImage(imageUrl)
    if (!buf) {
      // 下载失败，返回原始 URL 让客户端处理
      return { code: 0, msg: '生成成功', data: { url: imageUrl } }
    }

    const uploadRes = await cloud.uploadFile({
      cloudPath: `artworks/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.png`,
      fileContent: buf,
    })

    // 3. 返回云存储 fileID（很小，不超限）
    return {
      code: 0,
      msg: '生成成功',
      data: {
        fileID: uploadRes.fileID,
        url: imageUrl,
      },
    }
  } catch (err) {
    console.error('generateImage error:', err.message || err)
    if (err.message === 'Timeout') return { code: -1, msg: '生图超时，请重试' }
    return { code: -1, msg: '网络异常：' + (err.message || '') }
  }
}
