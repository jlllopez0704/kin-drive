import React from 'react'
import AppTabs from './AppTabs'

import { Button } from "@/components/ui/button"
export function AppHeader({
  currentUser,
  membersCount = 0,
  filesCount = 0,
  usersCount = 0,
  onLogout,
  // showUserPanel,
  onToggleUserPanel,
  tabs,
  activeTab,
  onTabChange,
}) {
  const isHead = currentUser?.role === 'administrator'

  return (
    <header className="app-header">
      <div className="app-header-left">
        <div className="app-brand">
          <div className="brand-logo-mark">
            <span className="brand-icon">🏡</span>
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
              KinDrive <span className="brand-version">v1.2.1</span>
            </h1>
            <p className="brand-tagline">Your family hub & secure shared vault</p>
          </div>
        </div>
      </div>

      {tabs && tabs.length > 0 && (
        <AppTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={onTabChange}
        />
      )}

      <div className="app-header-right">
        <div className="header-stats-pill">
          <div className="stat-item" title="Total family members">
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

        {/* {isHead && (
          <Button
            type="button"
            className={`admin-panel-toggle-btn ${showUserPanel ? 'active' : ''}`}
            onClick={onToggleUserPanel}
            title="Toggle user management panel"
          >
            <span className="btn-icon">⚙️</span>
            <span className="btn-label">{showUserPanel ? 'Close Users' : 'Manage Users'}</span>
            {usersCount > 0 && <span className="counter-chip">{usersCount}</span>}
          </Button>
        )} */}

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
    </header>
  )
}

export default AppHeader

