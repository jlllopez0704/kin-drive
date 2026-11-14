import AppHeader from './AppHeader'
import packageJson from '../../../package.json'
import homepageImage from '../../assets/homepage.jpg.jpg'

export function AppLayout({
  currentUser,
  membersCount = 0,
  filesCount = 0,
  usersCount = 0,
  onLogout,
  onUserUpdate,
  tabs,
  activeTab,
  onTabChange,
  backgroundImage = homepageImage,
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
            onUserUpdate={onUserUpdate}
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={onTabChange}
          />
        </div>
      </div>

      <main
        className="app-shell-content"
        style={{
          backgroundImage: `linear-gradient(115deg, rgba(8, 18, 31, 0.7), rgba(8, 18, 31, 0.3)), url(${backgroundImage || homepageImage})`,
          backgroundPosition: 'center',
          backgroundSize: 'cover',
          backgroundRepeat: 'no-repeat',
          backgroundAttachment: 'fixed',
        }}
      >
        <div className="app-shell-container">
          {children}
        </div>
      </main>

      <footer className="app-shell-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <strong>KinDrive</strong>
            <span className="footer-divider">•</span>
            <span>Your family, organized & protected</span>
          </div>
          <div className="footer-version">v{packageJson.version}</div>
        </div>
      </footer>
    </div>
  )
}

export default AppLayout
