// cloudfunctions/getArtworks/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { pageSize } = event
  const size = Math.min(pageSize || 12, 30)

  try {
    const res = await db.collection('artworks')
      .orderBy('createdAt', 'desc')
      .limit(size)
      .get()

    // 只返回 fileID，客户端自行获取临时 URL（避免云函数超时）
    const list = res.data.map(a => ({
      _id: a._id,
      prompt: a.prompt,
      author: a.author,
      fileID: a.fileID || '',
    }))

    return { code: 0, data: { list, hasMore: res.data.length === size } }
  } catch (err) {
    console.error('getArtworks error:', err)
    return { code: -1, msg: '加载失败' }
  }
}
