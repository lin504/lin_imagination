// pages/exhibition/exhibition.ts

interface Artwork {
  _id: string
  prompt: string
  author: string
  fileID: string
  imageUrl?: string
}

Page({
  data: {
    leftList: [] as Artwork[],
    rightList: [] as Artwork[],
    refreshing: false,
    loading: false,
    hasMore: true,
    _loaded: false,
  },

  onLoad() {
    this.loadArtworks()
    this.data._loaded = true
  },

  onShow() {
    const tabBar = this.getTabBar()
    if (tabBar) tabBar.setData({ selected: 0 })
    // 首次加载后不再自动刷新，用户下拉手动刷新
  },

  loadArtworks() {
    this.setData({ loading: true })
    wx.cloud.callFunction({
      name: 'getArtworks',
      data: { pageSize: 12 },
      success: (res: any) => {
        if (res.result.code === 0) {
          const list: Artwork[] = res.result.data.list
          this._loadImages(list, (items) => {
            // 只保留能显示图片的卡片
            const valid = items.filter(a => a.imageUrl)
            const { left, right } = balanceWaterfall(valid)
            this.setData({ loading: false, leftList: left, rightList: right, hasMore: res.result.data.hasMore })
          })
        } else {
          this.setData({ loading: false })
        }
      },
      fail: () => this.setData({ loading: false }),
    })
  },

  /** 批量获取云存储临时 URL */
  _loadImages(list: Artwork[], cb: (items: Artwork[]) => void) {
    const fileIDs = list.map(a => a.fileID).filter(Boolean)
    if (!fileIDs.length) return cb(list)
    wx.cloud.getTempFileURL({
      fileList: fileIDs.slice(0, 12),  // 限制批量数量
      success: (tmpRes) => {
        tmpRes.fileList.forEach((f: any) => {
          if (f.tempFileURL) {
            const item = list.find(a => a.fileID === f.fileID)
            if (item) item.imageUrl = f.tempFileURL
          }
        })
        cb(list)
      },
      fail: () => cb(list),
    })
  },

  onRefresh() {
    if (this.data.refreshing) return
    this.setData({ refreshing: true })
    wx.cloud.callFunction({
      name: 'getArtworks',
      data: { pageSize: 12 },
      success: (res: any) => {
        if (res.result.code === 0) {
          const list: Artwork[] = res.result.data.list
          this._loadImages(list, (items) => {
            const valid = items.filter(a => a.imageUrl)
            const { left, right } = balanceWaterfall(valid)
            this.setData({ refreshing: false, leftList: left, rightList: right, hasMore: res.result.data.hasMore })
            wx.showToast({ title: '已刷新', icon: 'success', duration: 1200 })
          })
        } else {
          this.setData({ refreshing: false })
        }
      },
      fail: () => this.setData({ refreshing: false }),
    })
  },

  onLoadMore() {
    if (this.data.loading || !this.data.hasMore) return
    this.setData({ loading: true })
    wx.cloud.callFunction({
      name: 'getArtworks',
      data: { pageSize: 12 },
      success: (res: any) => {
        if (res.result.code === 0) {
          const more: Artwork[] = res.result.data.list
          if (!more.length) { this.setData({ loading: false, hasMore: false }); return }
          this._loadImages(more, (items) => {
            const valid = items.filter(a => a.imageUrl)
            const merged = [...this.data.leftList, ...this.data.rightList, ...valid]
            const { left, right } = balanceWaterfall(merged)
            this.setData({ loading: false, leftList: left, rightList: right, hasMore: res.result.data.hasMore })
          })
        } else {
          this.setData({ loading: false })
        }
      },
      fail: () => this.setData({ loading: false }),
    })
  },

  onCardTap(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    const all = [...this.data.leftList, ...this.data.rightList]
    const artwork = all.find(a => a._id === id)
    if (!artwork) return
    wx.navigateTo({
      url: `/pages/detail/detail?prompt=${encodeURIComponent(artwork.prompt)}&author=${encodeURIComponent(artwork.author)}&fileid=${encodeURIComponent(artwork.fileID || '')}`,
    })
  },
})

function balanceWaterfall(items: Artwork[]): { left: Artwork[]; right: Artwork[] } {
  const left: Artwork[] = []
  const right: Artwork[] = []
  let leftH = 0, rightH = 0
  for (const item of items) {
    const h = 260 + item.prompt.length * 2
    if (leftH <= rightH) { left.push(item); leftH += h }
    else { right.push(item); rightH += h }
  }
  return { left, right }
}
