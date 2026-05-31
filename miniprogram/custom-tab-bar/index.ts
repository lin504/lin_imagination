// custom-tab-bar/index.ts
Component({
  data: {
    selected: 0,
    list: [
      { pagePath: 'pages/exhibition/exhibition', text: '展览' },
      { pagePath: 'pages/creation/creation', text: '创作' },
      { pagePath: 'pages/mine/mine', text: '我的' },
    ],
  },

  methods: {
    switchTab(e: WechatMiniprogram.TouchEvent) {
      const index = Number(e.currentTarget.dataset.index)
      if (this.data.selected === index) return
      // Immediately update visual state before navigation
      this.setData({ selected: index })
      wx.switchTab({ url: '/' + this.data.list[index].pagePath })
    },
  },

  pageLifetimes: {
    show() {
      // Sync selected tab with current page
      const pages = getCurrentPages()
      if (pages.length) {
        const route = '/' + pages[pages.length - 1].route
        const idx = this.data.list.findIndex(item => route.includes(item.pagePath))
        if (idx >= 0) this.setData({ selected: idx })
      }
    },
  },
})
