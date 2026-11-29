// Izin minimum yang diperlukan fitur utama tiap halaman; backend tetap otoritatif.
export const pagePermissions = {
  '/stocks': ['market.view'],
  '/fundamental': ['market.view'],
  '/screener': ['market.view'],
  '/portfolios': ['portfolio.view'],
  '/risk': ['risk.calculate'],
  '/paper': ['trading.history'],
  '/backtests': ['backtest.run', 'market.view'],
  '/intelligence': ['market.view'],
  '/news': ['news.view'],
  '/calendar': ['market.view'],
  '/account': ['account.view'],
  '/source-settings': ['settings.manage', 'market.view'],
  '/source-comparison': ['market.view'],
  '/users': ['user.view'],
  '/audit': ['system.audit'],
  '/models': ['model.manage'],
}
export const canOpenPage = (session, path) => (pagePermissions[path] || []).every(permission => session.can(permission))
