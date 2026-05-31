// cloudfunctions/userLogin/index.js
// 用户登录注册云函数
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  // 参数: nickName, avatarUrl (来自 wx.getUserProfile)
  const { nickName, avatarUrl } = event

  try {
    // 查询用户是否已存在
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get()

    if (userRes.data.length > 0) {
      // 已注册 → 更新昵称头像，返回用户数据
      const user = userRes.data[0]
      await db.collection('users').doc(user._id).update({
        data: {
          nickName: nickName || user.nickName,
          avatarUrl: avatarUrl || user.avatarUrl,
          updatedAt: db.serverDate(),
        },
      })
      return {
        code: 0,
        msg: '登录成功',
        data: {
          _id: user._id,
          nickName: nickName || user.nickName,
          avatarUrl: avatarUrl || user.avatarUrl,
          points: user.points || 0,
          checkinStreak: user.checkinStreak || 0,
          hasCheckedInToday: user.hasCheckedInToday || false,
          lastCheckinDate: user.lastCheckinDate || '',
          creationHistory: user.creationHistory || [],
          isNewUser: false,
        },
      }
    } else {
      // 新用户 → 创建记录
      const newUser = {
        _openid: openid,
        nickName: nickName || '微信用户',
        avatarUrl: avatarUrl || '',
        points: 280,                        // 新用户初始积分
        checkinStreak: 0,
        hasCheckedInToday: false,
        lastCheckinDate: '',
        creationHistory: [],
        createdAt: db.serverDate(),
        updatedAt: db.serverDate(),
      }
      const addRes = await db.collection('users').add({ data: newUser })
      return {
        code: 0,
        msg: '注册成功',
        data: {
          _id: addRes._id,
          nickName: newUser.nickName,
          avatarUrl: newUser.avatarUrl,
          points: newUser.points,
          checkinStreak: newUser.checkinStreak,
          hasCheckedInToday: newUser.hasCheckedInToday,
          lastCheckinDate: newUser.lastCheckinDate,
          creationHistory: newUser.creationHistory,
          isNewUser: true,
        },
      }
    }
  } catch (err) {
    console.error('userLogin error:', err)
    return { code: -1, msg: '服务器错误，请稍后重试' }
  }
}
