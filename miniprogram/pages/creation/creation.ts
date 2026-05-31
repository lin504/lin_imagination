// pages/creation/creation.ts

const app = getApp<{ globalData: { isLoggedIn: boolean; points: number; creationHistory: Array<{ prompt: string; date: string; tone: number }> }; saveState: () => void }>()

const TEMPLATES = [
  { label: '二次元动漫', prompt: '二次元动漫少女，JK制服，樱花飘落，新海诚风格，高画质，柔和光影' },
  { label: '田园风景',   prompt: '宫崎骏风格田园风光，蓝天白云，绿色山丘，手绘水彩质感，治愈系' },
  { label: '人像摄影',   prompt: '专业人像摄影，温柔光影，浅景深，胶片质感，日系小清新' },
  { label: '赛博朋克',   prompt: '赛博朋克城市夜景，霓虹灯，雨夜街道，电影级光影，4K高清' },
  { label: '水墨国风',   prompt: '水墨中国山水画，云雾缭绕，古松飞瀑，留白构图，禅意' },
  { label: '油画艺术',   prompt: '梵高后印象派风格，漩涡星空，厚涂油画质感，蓝黄对比色' },
]

const SENSITIVE_WORDS = ['暴力', '色情', '血腥', '武器', '毒品']

Page({
  data: {
    promptText: '',
    promptLength: 0,
    templates: TEMPLATES,
    historyPrompts: [] as string[],
    isGenerating: false,
    showResult: false,
    resultImage: '',     // 云存储 fileID 的临时 URL（用于展示）
    resultFileID: '',    // 云存储 fileID（用于保存）
    progress: 0,
  },

  _progressTimer: 0,

  onLoad() {
    this.setData({ historyPrompts: app.globalData.creationHistory.map(h => h.prompt) })
  },

  onShow() {
    const tabBar = this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 1 })
  },

  onUnload() {
    if (this._progressTimer) clearInterval(this._progressTimer)
  },

  onPromptInput(e: WechatMiniprogram.TextareaInput) {
    const val = e.detail.value
    this.setData({ promptText: val, promptLength: val.trim().length })
  },

  onTemplateTap(e: WechatMiniprogram.TouchEvent) {
    if (this.data.isGenerating) return
    const prompt = e.currentTarget.dataset.prompt
    this.setData({ promptText: prompt, promptLength: prompt.length })
  },

  onHistoryTap(e: WechatMiniprogram.TouchEvent) {
    if (this.data.isGenerating) return
    const prompt = e.currentTarget.dataset.prompt
    this.setData({ promptText: prompt, promptLength: prompt.length })
  },

  /** 调用云函数生成画作 */
  onGenerate() {
    const { promptText, promptLength, isGenerating } = this.data
    if (isGenerating || !promptLength) return

    // 敏感词过滤
    if (SENSITIVE_WORDS.some(w => promptText.includes(w))) {
      wx.showToast({ title: '提示词包含违规内容，请修改', icon: 'none', duration: 2400 })
      return
    }

    this.setData({ isGenerating: true, showResult: false, progress: 0 })

    // 进度动画 (前端模拟，不受网络影响)
    const startTime = Date.now()
    this._progressTimer = setInterval(() => {
      const elapsed = Date.now() - startTime
      const pct = Math.min(Math.round((elapsed / 28000) * 90), 90) // 最高 90%，完成后跳 100%
      this.setData({ progress: pct })
    }, 200)

    // 调用云函数
    wx.cloud.callFunction({
      name: 'generateImage',
      data: {
        prompt: promptText.trim(),
        size: '1024x1024',
        n: 1,
      },
      success: (res: any) => {
        clearInterval(this._progressTimer)
        this.setData({ progress: 100 })

        const result = res.result
        if (result.code === 0) {
          setTimeout(() => {
            const d = result.data
            const fileID = d.fileID || ''

            // 获取临时 URL 用于展示
            const doShow = (displayUrl: string) => {
              const now = new Date()
              const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
              app.globalData.creationHistory.unshift({
                prompt: promptText.trim(),
                date: dateStr,
                tone: 0,
                fileID: fileID,
              })
              if (app.globalData.creationHistory.length > 20) app.globalData.creationHistory.pop()
              app.saveState()

              this.setData({
                isGenerating: false,
                showResult: true,
                resultImage: displayUrl,
                resultFileID: fileID,
                promptText: '',        // 清空输入框，允许继续输入
                promptLength: 0,
                historyPrompts: app.globalData.creationHistory.map(h => h.prompt),
              })
              wx.showToast({ title: '画作生成成功', icon: 'success', duration: 1800 })
            }

            if (fileID) {
              wx.cloud.getTempFileURL({
                fileList: [fileID],
                success: (tmpRes) => {
                  doShow(tmpRes.fileList[0]?.tempFileURL || d.url || '')
                },
                fail: () => doShow(d.url || ''),
              })
            } else {
              doShow(d.url || '')
            }
          }, 400)
        } else {
          this.setData({ isGenerating: false })
          wx.showToast({ title: result.msg || '生成失败', icon: 'none', duration: 2400 })
        }
      },
      fail: (err: any) => {
        clearInterval(this._progressTimer)
        this.setData({ isGenerating: false })
        console.error('云函数调用失败:', err)
        wx.showToast({ title: '网络异常，请重试', icon: 'none', duration: 2000 })
      },
    })
  },

  /** 分享到展览 — 写入云数据库 */
  onShare() {
    if (!app.globalData.isLoggedIn) {
      wx.showToast({ title: '请先登录后再分享', icon: 'none', duration: 2000 })
      return
    }
    const { resultFileID, promptText } = this.data
    if (!resultFileID) {
      wx.showToast({ title: '请先生成画作', icon: 'none', duration: 2000 })
      return
    }
    wx.cloud.callFunction({
      name: 'shareArtwork',
      data: { prompt: promptText, fileID: resultFileID },
      success: (res: any) => {
        if (res.result.code === 0) {
          wx.showToast({ title: '已分享至展览广场', icon: 'success', duration: 2000 })
        } else {
          wx.showToast({ title: res.result.msg || '分享失败', icon: 'none', duration: 2000 })
        }
      },
      fail: () => wx.showToast({ title: '网络异常', icon: 'none', duration: 2000 }),
    })
  },

  /** 保存至相册 — 权限预检 → 云存储下载 → 保存相册 → 扣积分 */
  onSave() {
    if (!app.globalData.isLoggedIn) {
      wx.showToast({ title: '请先登录后再保存', icon: 'none', duration: 2000 })
      return
    }
    if (app.globalData.points < 30) {
      wx.showToast({ title: `积分不足，当前剩余 ${app.globalData.points}`, icon: 'none', duration: 2400 })
      return
    }
    const { resultFileID, resultImage } = this.data
    if (!resultFileID && !resultImage) {
      wx.showToast({ title: '请先生成画作', icon: 'none', duration: 2000 })
      return
    }

    wx.getSetting({
      success: (settingRes) => {
        if (settingRes.authSetting['scope.writePhotosAlbum'] === false) {
          wx.showModal({
            title: '相册权限',
            content: '保存图片需要访问你的相册，请在设置中开启权限',
            confirmText: '去设置', cancelText: '取消',
            success: (m) => { if (m.confirm) wx.openSetting() },
          })
          return
        }
        this._doSave()
      },
      fail: () => this._doSave(),
    })
  },

  _doSave() {
    const { resultFileID, resultImage } = this.data
    wx.showLoading({ title: '保存中…' })

    const save = (filePath: string) => {
      wx.hideLoading()
      this._saveAndDeduct(filePath)
    }

    if (resultFileID) {
      // 从云存储下载到本地
      wx.cloud.downloadFile({
        fileID: resultFileID,
        success: (res) => save(res.tempFilePath),
        fail: () => {
          wx.hideLoading()
          wx.showToast({ title: '图片下载失败', icon: 'none', duration: 2000 })
        },
      })
    } else if (resultImage) {
      save(resultImage)
    }
  },

  /** 写入相册 + 云端扣积分 */
  _saveAndDeduct(filePath: string) {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        // 云端同步扣积分 + 本地更新
        wx.cloud.callFunction({
          name: 'deductPoints',
          data: { amount: 30, reason: '保存画作至相册' },
          success: (cloudRes: any) => {
            if (cloudRes.result.code === 0) {
              app.globalData.points = cloudRes.result.data.balanceAfter
            } else {
              // 云端失败，本地兜底扣积分
              app.globalData.points -= 30
            }
            app.saveState()
            wx.showToast({
              title: `已保存至相册 · 消耗30积分 · 剩余${app.globalData.points}`,
              icon: 'success',
              duration: 2400,
            })
          },
          fail: () => {
            // 云函数调用失败，本地兜底
            app.globalData.points -= 30
            app.saveState()
            wx.showToast({
              title: `已保存至相册 · 消耗30积分 · 剩余${app.globalData.points}`,
              icon: 'success',
              duration: 2400,
            })
          },
        })
      },
      fail: (err: any) => {
        if (err.errMsg.includes('auth deny') || err.errMsg.includes('authorize')) {
          wx.showModal({
            title: '相册权限不足',
            content: '保存图片需要相册权限，请在设置中手动开启',
            confirmText: '去设置',
            cancelText: '取消',
            success: (modalRes) => {
              if (modalRes.confirm) wx.openSetting()
            },
          })
        } else if (err.errMsg.includes('file not exists')) {
          wx.showToast({ title: '图片文件丢失，请重新生成', icon: 'none', duration: 2000 })
        } else {
          wx.showToast({ title: '保存失败，请重试', icon: 'none', duration: 2000 })
        }
      },
    })
  },
})
