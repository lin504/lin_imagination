// pages/detail/detail.ts

const app = getApp<{ globalData: { isLoggedIn: boolean; points: number }; saveState: () => void }>()

Page({
  data: {
    prompt: '',
    author: '',
    imageUrl: '',
    fileID: '',
    date: '',
  },

  onLoad(options: Record<string, string>) {
    const fileID = decodeURIComponent(options.fileid || '')
    const imageUrl = decodeURIComponent(options.image || '')
    this.setData({
      prompt: decodeURIComponent(options.prompt || ''),
      author: decodeURIComponent(options.author || ''),
      fileID,
      imageUrl,
      date: decodeURIComponent(options.date || ''),
    })

    // 如果有 fileID，获取临时 URL
    if (fileID) {
      wx.cloud.getTempFileURL({
        fileList: [fileID],
        success: (res) => {
          if (res.fileList[0]?.tempFileURL) {
            this.setData({ imageUrl: res.fileList[0].tempFileURL })
          }
        },
      })
    }
  },

  onShare() {
    if (!app.globalData.isLoggedIn) {
      wx.showToast({ title: '请先登录后再分享', icon: 'none', duration: 2000 })
      return
    }
    const { fileID, prompt } = this.data
    if (!fileID) {
      wx.showToast({ title: '没有可分享的图片', icon: 'none', duration: 2000 })
      return
    }
    wx.showLoading({ title: '分享中…' })
    wx.cloud.callFunction({
      name: 'shareArtwork',
      data: { prompt, fileID },
      success: (res: any) => {
        wx.hideLoading()
        if (res.result.code === 0) {
          wx.showToast({ title: '已分享至展览广场', icon: 'success', duration: 2000 })
        } else {
          wx.showToast({ title: res.result.msg || '分享失败', icon: 'none', duration: 2000 })
        }
      },
      fail: () => {
        wx.hideLoading()
        wx.showToast({ title: '网络异常', icon: 'none', duration: 2000 })
      },
    })
  },

  onSave() {
    if (!app.globalData.isLoggedIn) {
      wx.showToast({ title: '请先登录后再保存', icon: 'none', duration: 2000 })
      return
    }
    if (app.globalData.points < 30) {
      wx.showToast({ title: `积分不足，当前剩余 ${app.globalData.points}`, icon: 'none', duration: 2400 })
      return
    }

    const { fileID, imageUrl } = this.data
    if (!fileID && !imageUrl) {
      // 没有图片 → 先生成
      this._generateAndSave()
      return
    }

    wx.getSetting({
      success: (s) => {
        if (s.authSetting['scope.writePhotosAlbum'] === false) {
          wx.showModal({
            title: '相册权限',
            content: '保存图片需要访问你的相册',
            confirmText: '去设置', cancelText: '取消',
            success: (m) => { if (m.confirm) wx.openSetting() },
          })
          return
        }
        this._downloadAndSave()
      },
      fail: () => this._downloadAndSave(),
    })
  },

  _downloadAndSave() {
    const { fileID } = this.data
    wx.showLoading({ title: '保存中…' })
    if (fileID) {
      wx.cloud.downloadFile({
        fileID,
        success: (res) => { wx.hideLoading(); this._saveFile(res.tempFilePath) },
        fail: () => { wx.hideLoading(); wx.showToast({ title: '下载失败', icon: 'none' }) },
      })
    } else {
      wx.hideLoading()
      wx.showToast({ title: '请先生成画作', icon: 'none' })
    }
  },

  _generateAndSave() {
    wx.showLoading({ title: '正在生成…' })
    wx.cloud.callFunction({
      name: 'generateImage',
      data: { prompt: this.data.prompt, size: '1024*1024' },
      success: (res: any) => {
        wx.hideLoading()
        if (res.result.code !== 0) {
          wx.showToast({ title: res.result.msg || '生成失败', icon: 'none' })
          return
        }
        const fileID = res.result.data?.fileID
        if (fileID) {
          this.setData({ fileID })
          wx.showLoading({ title: '保存中…' })
          wx.cloud.downloadFile({
            fileID,
            success: (dl) => { wx.hideLoading(); this._saveFile(dl.tempFilePath) },
            fail: () => { wx.hideLoading(); wx.showToast({ title: '下载失败', icon: 'none' }) },
          })
        }
      },
      fail: () => { wx.hideLoading(); wx.showToast({ title: '生成失败', icon: 'none' }) },
    })
  },

  _saveFile(filePath: string) {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        wx.cloud.callFunction({
          name: 'deductPoints',
          data: { amount: 30, reason: '详情页保存' },
          success: (r: any) => {
            if (r.result.code === 0) app.globalData.points = r.result.data.balanceAfter
            else app.globalData.points -= 30
            app.saveState()
            wx.showToast({ title: `已保存 · 剩余${app.globalData.points}积分`, icon: 'success' })
          },
          fail: () => {
            app.globalData.points -= 30; app.saveState()
            wx.showToast({ title: `已保存 · 剩余${app.globalData.points}积分`, icon: 'success' })
          },
        })
      },
      fail: (err: any) => {
        if (err.errMsg.includes('auth deny')) {
          wx.showModal({ title: '相册权限不足', content: '请在设置中开启', confirmText: '去设置', cancelText: '取消', success: (m) => { if (m.confirm) wx.openSetting() } })
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' })
        }
      },
    })
  },
})
