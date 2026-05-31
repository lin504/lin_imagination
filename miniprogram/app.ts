// app.ts

interface IGlobalData {
  userInfo: WechatMiniprogram.UserInfo | null
  isLoggedIn: boolean
  points: number
  checkinStreak: number
  hasCheckedInToday: boolean
  creationHistory: Array<{ prompt: string; date: string; tone: number }>
  _userId: string  // cloud DB user doc _id
}

App<IGlobalData>({
  globalData: {
    userInfo: null,
    isLoggedIn: false,
    points: 280,
    checkinStreak: 0,
    hasCheckedInToday: false,
    creationHistory: [],
    _userId: '',
  },

  onLaunch() {
    // 初始化云开发
    if (wx.cloud) {
      wx.cloud.init({
        env: 'cloud1-d8gymmrvn3842517b',
        traceUser: true,
      })
    }

    // 从本地缓存恢复登录态
    const stored = wx.getStorageSync('appState')
    if (stored) {
      if (stored.isLoggedIn) this.globalData.isLoggedIn = stored.isLoggedIn
      if (stored.points != null) this.globalData.points = stored.points
      if (stored.checkinStreak != null) this.globalData.checkinStreak = stored.checkinStreak
      if (stored.hasCheckedInToday != null) this.globalData.hasCheckedInToday = stored.hasCheckedInToday
      if (stored.creationHistory) this.globalData.creationHistory = stored.creationHistory
      if (stored._userId) this.globalData._userId = stored._userId
      if (stored.userInfo) this.globalData.userInfo = stored.userInfo
    }
  },

  /** 持久化到本地存储 */
  saveState() {
    wx.setStorageSync('appState', {
      isLoggedIn: this.globalData.isLoggedIn,
      points: this.globalData.points,
      checkinStreak: this.globalData.checkinStreak,
      hasCheckedInToday: this.globalData.hasCheckedInToday,
      creationHistory: this.globalData.creationHistory,
      _userId: this.globalData._userId,
      userInfo: this.globalData.userInfo,
    })
  },

  /** 清除登录态 */
  clearLoginState() {
    this.globalData.isLoggedIn = false
    this.globalData.userInfo = null
    this.globalData._userId = ''
    this.globalData.points = 280
    this.globalData.checkinStreak = 0
    this.globalData.hasCheckedInToday = false
    this.globalData.creationHistory = []
    wx.removeStorageSync('appState')
  },

  /** 全局 Toast */
  showToast(message: string, type: 'success' | 'error' | 'warning' = 'success') {
    wx.showToast({ title: message, icon: type === 'warning' ? 'none' : type, duration: 2000 })
  },
})
