// pages/mine/mine.ts

const app = getApp<{
  globalData: {
    isLoggedIn: boolean
    userInfo: WechatMiniprogram.UserInfo | null
    points: number
    checkinStreak: number
    hasCheckedInToday: boolean
    creationHistory: Array<{ prompt: string; date: string; tone: number }>
    _userId: string
  }
  saveState: () => void
  clearLoginState: () => void
}>()

const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '日']

Page({
  data: {
    isLoggedIn: false,
    userName: '创意小画家',
    userAvatar: '🐱',
    hasAvatarImg: false,    // userAvatar 是否是图片路径
    avatarUrl: '',          // 用户选择的头像
    nickName: '',           // 用户输入的昵称
    loginLoading: false,    // 登录请求中
    points: 280,
    checkinStreak: 0,
    hasCheckedInToday: false,
    checkinProgress: 0,
    dayLabels: DAY_LABELS,
    dayStatus: [] as string[],
    creationHistory: [] as Array<{ prompt: string; date: string; tone: number }>,
    historyImages: {} as Record<string, string>, // fileID → tempURL 映射
  },

  onShow() {
    this.syncFromGlobal()
    const tabBar = this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 2 })
  },

  syncFromGlobal() {
    const g = app.globalData
    const streak = g.checkinStreak
    const progress = Math.min(streak / 7 * 100, 100)
    const status: string[] = []
    for (let i = 0; i < 7; i++) {
      if (g.hasCheckedInToday) {
        status.push(i < streak ? 'done' : 'pending')
      } else {
        if (i < streak) status.push('done')
        else if (i === streak) status.push('today')
        else status.push('pending')
      }
    }

    const av = g.userInfo?.avatarUrl || ''
    this.setData({
      isLoggedIn: g.isLoggedIn,
      points: g.points,
      checkinStreak: g.checkinStreak,
      hasCheckedInToday: g.hasCheckedInToday,
      checkinProgress: progress,
      dayStatus: status,
      creationHistory: g.creationHistory.filter(h => (h as any).fileID),
      userName: g.userInfo?.nickName || '创意小画家',
      userAvatar: av || '🐱',
      hasAvatarImg: !!av,
    })

    // 加载历史图片的临时 URL
    this._loadHistoryImages()
  },

  /** 获取历史记录中有 fileID 的图片临时 URL */
  _loadHistoryImages() {
    const fileIDs = app.globalData.creationHistory
      .filter(h => (h as any).fileID)
      .map(h => (h as any).fileID as string)
    if (!fileIDs.length) return

    wx.cloud.getTempFileURL({
      fileList: fileIDs.slice(0, 10),  // 限制批量数量，避免超时
      success: (res) => {
        const map: Record<string, string> = {}
        res.fileList.forEach((f: any) => {
          if (f.tempFileURL) map[f.fileID] = f.tempFileURL
        })
        this.setData({ historyImages: map })
      },
      fail: () => {},  // 静默失败
    })
  },

  /** 选择头像 — 微信原生头像选择器 */
  onChooseAvatar(e: WechatMiniprogram.ButtonChooseAvatar) {
    this.setData({ avatarUrl: e.detail.avatarUrl })
  },

  /** 若 getUserProfile 失败 → 引导用户手动填写昵称 */
  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickName: e.detail.value })
  },
  onNicknameBlur(e: WechatMiniprogram.Input) {
    this.setData({ nickName: e.detail.value })
  },

  /** 确认登录 — 调用云函数完成注册/登录 */
  onConfirmLogin() {
    if (!this.data.nickName) return
    this.setData({ loginLoading: true })
    this._doCloudLogin(this.data.nickName, this.data.avatarUrl || '')
  },

  /** 调用云函数完成登录/注册 */
  _doCloudLogin(nickName: string, avatarUrl: string) {
    wx.cloud.callFunction({
      name: 'userLogin',
      data: { nickName, avatarUrl },
      success: (cloudRes: any) => {
        this.setData({ loginLoading: false })
        const result = cloudRes.result
        if (result.code === 0) {
          const d = result.data
          app.globalData.isLoggedIn = true
          app.globalData.userInfo = { nickName, avatarUrl } as WechatMiniprogram.UserInfo
          app.globalData.points = d.points
          app.globalData.checkinStreak = d.checkinStreak
          app.globalData.hasCheckedInToday = d.hasCheckedInToday
          app.globalData.creationHistory = d.creationHistory || []
          app.globalData._userId = d._id
          app.saveState()
          this.syncFromGlobal()
          wx.showToast({ title: d.isNewUser ? '注册成功' : '登录成功', icon: 'success', duration: 1800 })
        } else {
          wx.showToast({ title: result.msg || '登录失败', icon: 'none', duration: 2000 })
        }
      },
      fail: () => {
        this.setData({ loginLoading: false })
        wx.showToast({ title: '网络异常，请重试', icon: 'none', duration: 2000 })
      },
    })
  },

  /** 每日签到 */
  onCheckin() {
    const g = app.globalData
    if (g.hasCheckedInToday) return
    if (!g.isLoggedIn) {
      wx.showToast({ title: '请先登录', icon: 'none', duration: 1800 })
      return
    }

    const prevStreak = g.checkinStreak
    g.hasCheckedInToday = true
    g.checkinStreak = Math.min(prevStreak + 1, 7)

    let earned = 5
    let bonusMsg = ''
    if (prevStreak === 2 && g.checkinStreak === 3) { earned += 15; bonusMsg = '连续 3 天 · 额外 +15' }
    else if (prevStreak === 6 && g.checkinStreak === 7) { earned += 50; bonusMsg = '连续 7 天 · 额外 +50' }

    g.points += earned
    app.saveState()
    this.syncFromGlobal()

    wx.showModal({
      title: '签到成功',
      content: `+${earned} 积分已到账${bonusMsg ? '\n' + bonusMsg : ''}`,
      showCancel: false,
      confirmText: '好的',
      confirmColor: '#1A1A1A',
    })
  },

  /** 跳转作品详情 */
  onHistoryTap(e: WechatMiniprogram.TouchEvent) {
    const { prompt, author, tone, date, fileid } = e.currentTarget.dataset
    let url = `/pages/detail/detail?prompt=${encodeURIComponent(prompt)}&author=${encodeURIComponent(author)}&art=${tone}&date=${encodeURIComponent(date)}`
    if (fileid) url += '&fileid=' + encodeURIComponent(fileid)
    wx.navigateTo({ url })
  },

  /** 退出登录 */
  onLogout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后需重新授权登录，确定退出？',
      confirmText: '确定退出',
      cancelText: '取消',
      confirmColor: '#1A1A1A',
      success: (res) => {
        if (res.confirm) {
          app.clearLoginState()
          this.syncFromGlobal()
          wx.showToast({ title: '已退出登录', icon: 'none', duration: 1800 })
        }
      },
    })
  },
})
