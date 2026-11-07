import { Button } from "@/components/ui/button"

export function AppTabs({
  tabs = [],
  activeTab,
  onTabChange,
  className = "",
  vertical = false,
}) {
  return (
    <nav className={`app-tabs-nav ${vertical ? 'vertical' : ''} ${className}`.trim()} aria-label="Sections">
      <div className={`app-tabs-container ${vertical ? 'vertical' : ''}`.trim()}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <Button
              key={tab.id}
              type="button"
              className={`app-tab-button ${isActive ? 'active' : ''}`}
              onClick={() => onTabChange(tab.id)}
              aria-selected={isActive}
              role="tab"
            >
              {tab.icon && <span className="tab-icon">{tab.icon}</span>}
              <span className="tab-label">{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className={`tab-count-badge ${isActive ? 'active' : ''}`}>
                  {tab.count}
                </span>
              )}
            </Button>
          )
        })}
      </div>
    </nav>
  )
}

export default AppTabs
