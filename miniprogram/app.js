App({
  globalData: {
    apiBaseUrl: 'http://127.0.0.1:8088',
    platform: 'MINIPROGRAM'
  },
  onLaunch() {
    console.log('[WordTrail MiniProgram] 启动完成，共享 Spring Boot 云同步服务')
  }
})
