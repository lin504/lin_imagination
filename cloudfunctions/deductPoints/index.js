// cloudfunctions/deductPoints/index.js
// 扣除积分云函数 — 原子操作，防止并发超扣
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { amount, reason } = event  // amount: 扣除数量, reason: 原因(可选)

  if (!amount || amount <= 0) {
    return { code: -1, msg: '扣除金额无效' }
  }

  try {
    // 查询用户
    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get()

    if (userRes.data.length === 0) {
      return { code: -1, msg: '用户不存在，请先登录' }
    }

    const user = userRes.data[0]

    // 检查积分是否充足
    if ((user.points || 0) < amount) {
      return { code: -1, msg: `积分不足，当前剩余 ${user.points}` }
    }

    // 原子更新：points = points - amount (仅在积分充足时)
    const updateRes = await db.collection('users')
      .where({
        _openid: openid,
        points: _.gte(amount),  // 二次校验：积分 ≥ 扣除量
      })
      .update({
        data: {
          points: _.inc(-amount),
          updatedAt: db.serverDate(),
        },
      })

    if (updateRes.stats.updated === 0) {
      return { code: -1, msg: '积分不足或操作冲突，请重试' }
    }

    // 记录积分流水 (可选，便于审计)
    await db.collection('pointsLog').add({
      data: {
        _openid: openid,
        type: 'deduct',
        amount: -amount,
        reason: reason || '保存画作',
        balanceAfter: user.points - amount,
        createdAt: db.serverDate(),
      },
    }).catch(() => {
      // 流水记录失败不影响主流程
      console.warn('pointsLog 写入失败')
    })

    return {
      code: 0,
      msg: '扣除成功',
      data: {
        amount: -amount,
        balanceAfter: user.points - amount,
      },
    }
  } catch (err) {
    console.error('deductPoints error:', err)
    return { code: -1, msg: '服务器错误，请稍后重试' }
  }
}
