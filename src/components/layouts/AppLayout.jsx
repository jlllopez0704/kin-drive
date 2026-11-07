import AppHeader from './AppHeader'

export function AppLayout({
  currentUser,
  membersCount = 0,
  filesCount = 0,
  usersCount = 0,
  onLogout,
  tabs,
  activeTab,
  onTabChange,
  children,
}) {
  return (
    <div className="app-shell">
      <div className="app-shell-topbar">
        <div className="app-shell-topbar-inner">
          <AppHeader
            currentUser={currentUser}
            membersCount={membersCount}
            filesCount={filesCount}
            usersCount={usersCount}
            onLogout={onLogout}
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={onTabChange}
          />
        </div>
      </div>

      <main className="app-shell-content">
        <div className="app-shell-container">
          {children}
        </div>
      </main>

      <footer className="app-shell-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <img src={`${import.meta.env.BASE_URL}kindrive-icon.png`} alt="" className="footer-logo-img" />
            <strong>KinDrive</strong>
            <span className="footer-divider">•</span>
            <span>Your family, organized & protected</span>
          </div>
          <div className="footer-version">v1.2</div>
        </div>
      </footer>
    </div>
  )
}

export default AppLayout
