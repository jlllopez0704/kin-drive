import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import AppTabs from './AppTabs'
import packageJson from '../../../package.json'
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
  DrawerFooter,
} from "@/components/ui/drawer"

export function AppHeader({
  currentUser,
  membersCount = 0,
  filesCount = 0,
  usersCount = 0,
  onLogout,
  tabs,
  activeTab,
  onTabChange,
}) {
  const [open, setOpen] = useState(false)
  const isHead = currentUser?.role === 'administrator'

  const handleTabChange = (tabId) => {
    onTabChange(tabId)
    setOpen(false)
  }

  return (
    <header className="app-header">
      <div className="app-header-left">
        {tabs && tabs.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="drawer-toggle-btn"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            title={open ? "Close navigation menu" : "Open navigation menu"}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        )}

        <div className="app-brand">
          <div className="brand-logo-mark">
            <img
              src={`${import.meta.env.BASE_URL}kindrive-icon.png`}
              alt="KinDrive"
              className="brand-logo-img"
            />
          </div>
          <div className="brand-text">
            <div className="brand-badge-row">
              <span className="brand-tag">FAMILY SPACE</span>
              {isHead ? (
                <span className="role-chip head-chip">👑 Family Head</span>
              ) : (
                <span className="role-chip member-chip">👤 Family Member</span>
              )}
            </div>
            <h1 className="brand-title">
              KinDrive <span className="brand-version">v{packageJson.version}</span>
            </h1>
            <p className="brand-tagline">Your family hub & secure shared vault</p>
          </div>
        </div>
      </div>

      <div className="app-header-right">
        <div className="header-stats-pill">
          <div className="stat-item" title={`${membersCount} family members and ${usersCount} linked accounts`}>
            <span className="stat-icon">👨‍👩‍👧‍👦</span>
            <div className="stat-meta">
              <strong>{membersCount}</strong>
              <span>Members</span>
            </div>
          </div>
          <div className="stat-divider" />
          <div className="stat-item" title="Stored files">
            <span className="stat-icon">📁</span>
            <div className="stat-meta">
              <strong>{filesCount}</strong>
              <span>Files</span>
            </div>
          </div>
        </div>

        <div className="user-profile-widget">
          <div className="user-avatar-circle">
            {(currentUser?.name || currentUser?.username || 'U')[0].toUpperCase()}
          </div>
          <div className="user-info">
            <span className="user-display-name">
              {currentUser?.name || currentUser?.username || 'User'}
            </span>
            <span className="user-handle">@{currentUser?.username}</span>
          </div>

          <Button
            type="button"
            onClick={onLogout}
            className="sign-out-btn"
            title="Sign out of KinDrive"
          >
            <span className="sign-out-icon">🚪</span>
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      {tabs && tabs.length > 0 && (
        <Drawer open={open} onOpenChange={setOpen} swipeDirection="left">
          <DrawerContent className="drawer-nav-content">
            <DrawerHeader className="drawer-nav-header">
              <div className="drawer-header-title-row">
                <div className="drawer-header-brand">
                  <img
                    src={`${import.meta.env.BASE_URL}kindrive-icon.png`}
                    alt="KinDrive"
                    className="drawer-brand-logo"
                  />
                  <div className="drawer-brand-text">
                    <DrawerTitle className="drawer-nav-title">KinDrive</DrawerTitle>
                    <DrawerDescription className="drawer-nav-subtitle">
                      Family Space & Vault
                    </DrawerDescription>
                  </div>
                </div>
                <DrawerClose
                  className="drawer-header-close-btn"
                  aria-label="Close navigation"
                >
                  <X className="size-4" />
                </DrawerClose>
              </div>
            </DrawerHeader>

            <div className="drawer-tabs-body">
              <div className="drawer-section-label">Sections</div>
              <AppTabs
                tabs={tabs}
                activeTab={activeTab}
                onTabChange={handleTabChange}
                vertical
              />
            </div>

            <DrawerFooter className="drawer-nav-footer">
              <div className="drawer-footer-user">
                <div className="user-avatar-circle mini">
                  {(currentUser?.name || currentUser?.username || 'U')[0].toUpperCase()}
                </div>
                <div className="drawer-footer-user-meta">
                  <span className="drawer-footer-username">{currentUser?.name || currentUser?.username}</span>
                  <span className="drawer-footer-role">{isHead ? '👑 Family Head' : '👤 Family Member'}</span>
                </div>
              </div>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      )}
    </header>
  )
}

export default AppHeader
