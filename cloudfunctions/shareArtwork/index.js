// cloudfunctions/shareArtwork/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { prompt, fileID } = event

  if (!prompt || !fileID) return { code: -1, msg: '参数不完整' }

  // 获取用户昵称
  const userRes = await db.collection('users').where({ _openid: openid }).get()
  const author = userRes.data[0]?.nickName || '匿名画师'

  try {
    await db.collection('artworks').add({
      data: {
        _openid: openid,
        prompt: prompt.trim(),
        author,
        fileID,
        createdAt: db.serverDate(),
      },
    })
    return { code: 0, msg: '分享成功' }
  } catch (err) {
    console.error('shareArtwork error:', err)
    return { code: -1, msg: '分享失败，请重试' }
  }
}
