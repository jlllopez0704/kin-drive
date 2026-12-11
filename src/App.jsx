
import { useEffect, useState, useRef } from 'react'
import AppLayout from './components/layouts/AppLayout'
import { Button } from "@/components/ui/button"
import { Toaster, toast } from "@/components/ui/toast"
import Families from './features/families/Families'
import AddFamilyMember from './features/families/AddFamilyMember'
import Directories from './features/directories/Directories'
import Shared from './features/shared/Shared'
import Movies from './features/movies/Movies'
import Settings from './features/settings/Settings'
import './App.css'
import homepageImage from './assets/homepage.jpg.jpg'
import { Input } from "@/components/ui/input"
import { useAuth } from '@/features/auth/useAuth'
import { ensureAccessToken, getAccessToken } from '@/lib/apiClient'
import { directoriesApi } from '@/features/directories/api'
import { familiesApi } from '@/features/families/api'
import { usersApi } from '@/features/users/api'
import { useDirectoriesState } from '@/features/directories/useDirectoriesState'
import { emptyForm, useFamiliesState } from '@/features/families/useFamiliesState'
import { useUsersState } from '@/features/users/useUsersState'
import { Eye, EyeOff } from 'lucide-react'
import GuestMoviesPage from './features/movies/GuestMoviesPage'

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  const mb = kb / 1024
  if (mb < 1024) return `${mb.toFixed(1)} MB`
  const gb = mb / 1024
  return `${gb.toFixed(2)} GB`
}

function formatFileType(file) {
  if (file.type) return file.type
  const extension = file.name?.split('.').pop()
  return extension && extension !== file.name ? extension.toUpperCase() : 'Unknown'
}

function isVideoFile(file) {
  return ['MP4', 'WEBM', 'OGG', 'MOV', 'M4V', 'AVI'].includes(formatFileType(file))
}

const REMEMBERED_USERNAME_KEY = 'kindrive_remembered_username'
const HOME_TITLE_KEY = 'kindrive_home_title'
const HOME_DESCRIPTION_KEY = 'kindrive_home_description'
const DEFAULT_HOME_TITLE = 'Lopez Family'
const DEFAULT_HOME_DESCRIPTION = 'A private space to keep your people close and your family’s memories within reach.'

function MainApp() {
  const { token, user: currentUser, ready: authReady, login, logout, setUser } = useAuth()
  const [loginForm, setLoginForm] = useState(() => ({
    username: localStorage.getItem(REMEMBERED_USERNAME_KEY) || '',
    password: '',
  }))
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBERED_USERNAME_KEY)))
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState('')

  const { members, setMembers, form, setForm, loading, setLoading, saving, setSaving,
    accountMember, setAccountMember, accountEditable, setAccountEditable, accountSaving, setAccountSaving } = useFamiliesState()
  const [error, setError] = useState('')

  const { users, setUsers, setUsersLoading, userSuccessMessage, setUserSuccessMessage } = useUsersState()
  const { files, setFiles, folders, setFolders, currentFolder, setCurrentFolder,
    filesLoading, setFilesLoading, uploading, setUploading, selectedFiles, setSelectedFiles,
    fileSearch, setFileSearch, fileFormat, setFileFormat, fileSizeOrder, setFileSizeOrder, filePage, setFilePage, fileLimit, setFileLimit, pagination: filePagination, setPagination: setFilePagination,
    uploadProgress, setUploadProgress, uploadConflicts, setUploadConflicts,
    setNoteName, noteContent, setNoteContent, noteFile, setNoteFile,
    noteEditing, setNoteEditing, noteSaving, setNoteSaving, showNoteModal, setShowNoteModal,
    setFolderMenu, storageInfo, setStorageInfo } = useDirectoriesState()
  const fileInputRef = useRef(null)
  const fileSearchTimerRef = useRef(null)

  const [activeTab, setActiveTab] = useState('home')
  const [moviesCount, setMoviesCount] = useState(0)
  const [sharedCount, setSharedCount] = useState(0)

  const [theme, setTheme] = useState(() => localStorage.getItem('kindrive_theme') || 'system')
  const [customBackground, setCustomBackground] = useState(() => localStorage.getItem('kindrive_custom_background') || null)
  const [homeTitle, setHomeTitle] = useState(() => localStorage.getItem(HOME_TITLE_KEY) || DEFAULT_HOME_TITLE)
  const [homeDescription, setHomeDescription] = useState(() => localStorage.getItem(HOME_DESCRIPTION_KEY) || DEFAULT_HOME_DESCRIPTION)

  useEffect(() => {
    const applyTheme = (currentTheme) => {
      const root = document.documentElement
      if (currentTheme === 'dark') {
        root.classList.add('dark')
      } else if (currentTheme === 'light') {
        root.classList.remove('dark')
      } else {
        const isSystemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        if (isSystemDark) {
          root.classList.add('dark')
        } else {
          root.classList.remove('dark')
        }
      }
    }

    applyTheme(theme)

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      const handleChange = (e) => {
        if (e.matches) {
          document.documentElement.classList.add('dark')
        } else {
          document.documentElement.classList.remove('dark')
        }
      }
      mediaQuery.addEventListener('change', handleChange)
      return () => mediaQuery.removeEventListener('change', handleChange)
    }
  }, [theme])

  const handleThemeChange = (newTheme) => {
    setTheme(newTheme)
    localStorage.setItem('kindrive_theme', newTheme)
  }

  const handleApplyBackground = (dataUrl) => {
    setCustomBackground(dataUrl)
    localStorage.setItem('kindrive_custom_background', dataUrl)
  }

  const handleResetBackground = () => {
    setCustomBackground(null)
    localStorage.removeItem('kindrive_custom_background')
  }

  const handleSaveHomeCaption = ({ title, description }) => {
    const nextTitle = (title ?? '').trim() || DEFAULT_HOME_TITLE
    const nextDescription = (description ?? '').trim() || DEFAULT_HOME_DESCRIPTION
    setHomeTitle(nextTitle)
    setHomeDescription(nextDescription)
    if (nextTitle === DEFAULT_HOME_TITLE) {
      localStorage.removeItem(HOME_TITLE_KEY)
    } else {
      localStorage.setItem(HOME_TITLE_KEY, nextTitle)
    }
    if (nextDescription === DEFAULT_HOME_DESCRIPTION) {
      localStorage.removeItem(HOME_DESCRIPTION_KEY)
    } else {
      localStorage.setItem(HOME_DESCRIPTION_KEY, nextDescription)
    }
  }

  const handleResetHomeCaption = () => {
    setHomeTitle(DEFAULT_HOME_TITLE)
    setHomeDescription(DEFAULT_HOME_DESCRIPTION)
    localStorage.removeItem(HOME_TITLE_KEY)
    localStorage.removeItem(HOME_DESCRIPTION_KEY)
  }

  useEffect(() => {
    const clearExpiredSessionData = () => {
      setMembers([])
      setUsers([])
      setFiles([])
      setFolders([])
      setCurrentFolder('')
      setLoading(false)
      setFilesLoading(false)
    }
    window.addEventListener('kindrive:auth-expired', clearExpiredSessionData)
    return () => window.removeEventListener('kindrive:auth-expired', clearExpiredSessionData)
  }, [setMembers, setUsers, setFiles, setFolders, setCurrentFolder, setLoading, setFilesLoading])

  function handleLogout() {
    void logout()
    setMembers([])
    setUsers([])
    setFiles([])
    setFolders([])
    setCurrentFolder('')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)
    setLoading(true)
    setFilesLoading(true)

    try {
      const trimmedUsername = loginForm.username.trim()
      await login({ ...loginForm, rememberMe })
      if (rememberMe && trimmedUsername) {
        localStorage.setItem(REMEMBERED_USERNAME_KEY, trimmedUsername)
      } else {
        localStorage.removeItem(REMEMBERED_USERNAME_KEY)
      }
      setLoginForm({
        username: rememberMe ? trimmedUsername : '',
        password: '',
      })
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setLoginLoading(false)
    }
  }

  async function loadFiles(folderPath = currentFolder, page = filePage, search = fileSearch, format = fileFormat, sizeOrder = fileSizeOrder, limit = fileLimit) {
    if (!token) return
    try {
      const data = await directoriesApi.browse(folderPath, page, search, format, sizeOrder, limit)
      setFiles(data.files)
      setFolders(data.folders)
      setFilePagination(data.pagination)
      setFilePage(data.pagination.page)
      if (data.storage) {
        setStorageInfo(data.storage)
      }
    } catch (err) {
      console.error(err)
      setError(err.message || 'Failed to load storage.')
    } finally {
      setFilesLoading(false)
    }
  }

  async function handleCreateFolder(folderNameToCreate) {
    const name = folderNameToCreate.trim()
    if (!name) return

    try {
      setError('')
      await directoriesApi.createFolder(name, currentFolder)

      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to create folder.')
    }
  }

  async function handleCreateNote(event, noteNameToCreate, noteContentToCreate, targetFolder = currentFolder) {
    event.preventDefault()
    const name = noteNameToCreate.trim()
    if (!name) return
    const fileName = name.toLowerCase().endsWith('.txt') ? name : `${name}.txt`

    try {
      setError('')
      const formData = new FormData()
      formData.append('folder', targetFolder)
      formData.append('files', new File([noteContentToCreate], fileName, { type: 'text/plain' }))
      await directoriesApi.createNote(formData)
      await loadFiles(targetFolder)
      return true
    } catch (err) {
      setError(err.message || 'Failed to create note.')
      return false
    }
  }

  async function openTextFile(file) {
    try {
      const response = await directoriesApi.readText(file.url)
      if (!response.ok) throw new Error('Failed to open text file.')
      setNoteFile(file)
      setNoteName(file.name)
      setNoteContent(await response.text())
      setNoteEditing(false)
      setShowNoteModal(true)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleUpdateNote(event) {
    event.preventDefault()
    if (!noteFile) return
    setNoteSaving(true)
    try {
      await directoriesApi.updateText(noteFile.path, noteContent)
      setNoteEditing(false)
      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to update note.')
    } finally {
      setNoteSaving(false)
    }
  }

  async function handleFolderDelete(folder) {
    try {
      await directoriesApi.deleteFolder(folder.path)
      setFolderMenu(null)
      await loadFiles(currentFolder)
      return true
    } catch (err) {
      setError(err.message || 'Failed to delete folder.')
      return false
    }
  }

  async function handleFileUpload(event, conflictAction = null) {
    event?.preventDefault()
    const safeUploadName = (name) => name.split(/[\\/]/).pop().replace(/[^a-zA-Z0-9._-]/g, '_')
    const conflictingNames = new Set((uploadConflicts || []).map(safeUploadName))
    const filesToUpload = conflictAction === 'skip'
      ? selectedFiles.filter((file) => !conflictingNames.has(safeUploadName(file.name)))
      : selectedFiles
    if (filesToUpload.length === 0) {
      setUploadConflicts(null)
      setSelectedFiles([])
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    try {
      await ensureAccessToken()
    } catch (err) {
      toast.add({ type: 'error', title: 'Upload failed', description: err.message || 'Your session expired. Sign in again to upload files.' })
      return
    }

    setUploading(true)
    setError('')
    const totalSize = filesToUpload.reduce((total, file) => total + file.size, 0)
    setUploadProgress({ loaded: 0, total: totalSize, percentage: 0, speed: 0 })

    const formData = new FormData()
    formData.append('folder', currentFolder)
    if (conflictAction && conflictAction !== 'skip') formData.append('conflictAction', conflictAction)
    filesToUpload.forEach((file) => formData.append('files', file))

    const xhr = new XMLHttpRequest()
    // Disable timeout to allow huge file uploads without time limits
    xhr.timeout = 0
    let lastLoaded = 0
    let lastTime = performance.now()
    let currentSpeed = 0

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        const now = performance.now()
        const timeDiff = (now - lastTime) / 1000 // seconds

        if (timeDiff >= 0.25) {
          const bytesDiff = progressEvent.loaded - lastLoaded
          currentSpeed = bytesDiff / timeDiff
          lastLoaded = progressEvent.loaded
          lastTime = now
        }

        const percentage = Math.round((progressEvent.loaded / progressEvent.total) * 100)
        setUploadProgress({
          loaded: progressEvent.loaded,
          total: progressEvent.total,
          percentage,
          speed: currentSpeed,
        })
      }
    }

    xhr.onload = async () => {
      setUploading(false)
      setUploadProgress(null)

      let data = {}
      try {
        data = JSON.parse(xhr.responseText)
      } catch {
        // no-op if not json
      }

      if (xhr.status === 401) {
        handleLogout()
        return
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        setUploadConflicts(null)
        setSelectedFiles([])
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        await loadFiles(currentFolder)
        toast.add({ type: 'success', title: 'Upload complete', description: data.message || `Successfully uploaded ${filesToUpload.length} file${filesToUpload.length === 1 ? '' : 's'}.` })
      } else {
        if (xhr.status === 409 && Array.isArray(data.conflicts)) {
          setUploadConflicts(data.conflicts)
          return
        }
        toast.add({ type: 'error', title: 'Upload failed', description: data.message || `Upload failed with status ${xhr.status}` })
      }
    }

    xhr.onerror = () => {
      setUploading(false)
      setUploadProgress(null)
      toast.add({ type: 'error', title: 'Upload failed', description: 'File upload failed due to a network error.' })
    }

    xhr.ontimeout = () => {
      setUploading(false)
      setUploadProgress(null)
      toast.add({ type: 'error', title: 'Upload timed out', description: 'File upload timed out.' })
    }

    xhr.open('POST', '/api/files')
    xhr.setRequestHeader('Authorization', `Bearer ${getAccessToken()}`)
    xhr.send(formData)
  }

  async function handleFileDelete(file) {
    try {
      setError('')
      await directoriesApi.deleteFile(file.path)
      await loadFiles(currentFolder, filePage, fileSearch)
      return true
    } catch (err) {
      setError(err.message || 'Failed to delete file.')
      return false
    }
  }

  async function loadUsers() {
    if (!token) return
    setUsersLoading(true)
    try {
      setUsers(await usersApi.list())
    } catch (err) {
      console.error('Failed to load users:', err)
    } finally {
      setUsersLoading(false)
    }
  }

  async function loadMembers() {
    if (!token) return
    try {
      setError('')

      setMembers(await familiesApi.list())
    } catch (err) {
      setError(err.message || 'Cannot connect to KinDrive API.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!token) return undefined
    const timer = window.setTimeout(() => {
      if (currentUser?.role === 'administrator') loadMembers()
      loadFiles()
      loadUsers()
      directoriesApi.getShared().then((d) => setSharedCount(d.total || 0)).catch(() => {})
    }, 0)
    return () => window.clearTimeout(timer)
    // These loaders intentionally run only when the authenticated user changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, currentUser?.role])

  function handleChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setUserSuccessMessage('')

    try {
      const data = await familiesApi.create({
          first_name: form.first_name,
          last_name: form.last_name,
          relationship: form.relationship || null,
          birth_date: form.birth_date || null,
          contact_number: form.contact_number || null,
          username: form.username,
          password: form.password,
          role: form.role,
      })

      setUserSuccessMessage(`Family member "${data.first_name} ${data.last_name}" added with account @${data.user_username}.`)
      setForm(emptyForm)
      await loadMembers()
      await loadUsers()
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id) {
    try {
      setError('')

      await familiesApi.delete(id)

      setMembers((previous) =>
        previous.filter((member) => member.id !== id)
      )
      return true
    } catch (err) {
      setError(err.message || 'Failed to delete member.')
      return false
    }
  }

  function openAccount(member) {
    setAccountMember({
      ...member,
      account_username: member.user_username || '',
      account_name: member.user_name || '',
      account_role: member.user_role || 'standard',
    })
    setAccountEditable(false)
  }

  async function saveAccount() {
    setAccountSaving(true)
    setError('')
    try {
      const memberData = await familiesApi.update(accountMember.id, {
          first_name: accountMember.first_name,
          last_name: accountMember.last_name,
          relationship: accountMember.relationship,
          birth_date: accountMember.birth_date,
          contact_number: accountMember.contact_number,
      })
      const data = await familiesApi.updateAccount(accountMember.id, {
          username: accountMember.account_username,
          name: accountMember.account_name,
          role: accountMember.account_role,
      })
      setMembers((previous) => previous.map((member) => member.id === accountMember.id
        ? { ...memberData, user_username: data.username, user_name: data.name, user_role: data.role }
        : member))
      setAccountMember(null)
      setUserSuccessMessage('Account updated successfully.')
    } catch (err) {
      setError(err.message || 'Failed to update account.')
    } finally {
      setAccountSaving(false)
    }
  }

  async function resetAccountPassword() {
    if (!accountMember) return
    setAccountSaving(true)
    setError('')
    try {
      const result = await familiesApi.resetPassword(accountMember.id)
      setUserSuccessMessage(
        result?.resetPassword
          ? `Password reset to ${result.resetPassword}`
          : (result?.message || 'Password reset successfully.')
      )
    } catch (err) {
      setError(err.message || 'Failed to reset password.')
    } finally {
      setAccountSaving(false)
    }
  }

  function handleFileSearch(search) {
    setFileSearch(search)
    setFilePage(1)
    window.clearTimeout(fileSearchTimerRef.current)
    fileSearchTimerRef.current = window.setTimeout(() => loadFiles(currentFolder, 1, search, fileFormat, fileSizeOrder, fileLimit), 250)
  }

  function handleFilePageChange(page) {
    setFilePage(page)
    setFilesLoading(true)
    void loadFiles(currentFolder, page, fileSearch, fileFormat, fileSizeOrder, fileLimit)
  }

  function handleFileLimitChange(limit) {
    const nextLimit = Number(limit) || 10
    setFileLimit(nextLimit)
    setFilePage(1)
    try {
      localStorage.setItem('kindrive_file_limit', String(nextLimit))
    } catch {
      // ignore
    }
    setFilesLoading(true)
    void loadFiles(currentFolder, 1, fileSearch, fileFormat, fileSizeOrder, nextLimit)
  }

  function handleFileFormatChange(format) {
    window.clearTimeout(fileSearchTimerRef.current)
    setFileFormat(format)
    setFilePage(1)
    setFilesLoading(true)
    void loadFiles(currentFolder, 1, fileSearch, format, fileSizeOrder, fileLimit)
  }

  function handleFileSizeOrderChange(sizeOrder) {
    window.clearTimeout(fileSearchTimerRef.current)
    setFileSizeOrder(sizeOrder)
    setFilePage(1)
    setFilesLoading(true)
    void loadFiles(currentFolder, 1, fileSearch, fileFormat, sizeOrder, fileLimit)
  }

  async function getDownloadUrl(path, pin) {
    const ticket = await directoriesApi.downloadTicket(path, pin)
    return ticket.url
  }

  if (!authReady) return <main className="app"><p>Restoring your session…</p></main>

  if (!token) {
    return (
      <div className="login-screen">
        <div
          className="login-backdrop"
          style={{ backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.4), rgba(15, 23, 42, 0.4)), url(${homepageImage})` }}
          aria-hidden="true"
        />
        <main className="login-container">
          <div className="login-card">
            <div className="login-logo-mark">
              <img src={`${import.meta.env.BASE_URL}kindrive-icon.png`} alt="KinDrive" className="login-logo-img" />
            </div>
            <p className="eyebrow">WELCOME TO</p>
            <h1>KinDrive</h1>
            <p className="subtitle">Sign in to access your family space & storage</p>

            {loginError && <div className="error-message">{loginError}</div>}

            <form onSubmit={handleLogin} className="login-form">
              <label>
                Username
                <Input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={loginForm.username}
                  onChange={(e) => setLoginForm((prev) => ({ ...prev, username: e.target.value }))}
                  required
                  autoFocus
                  placeholder="Enter username"
                />
              </label>

              <label>
                Password
                <span className="password-input-wrapper">
                  <Input
                    type={showLoginPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm((prev) => ({ ...prev, password: e.target.value }))}
                    required
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    className="password-visibility-toggle"
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showLoginPassword}
                    onClick={() => setShowLoginPassword((visible) => !visible)}
                  >
                    {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>

              <label className="remember-me-option">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setRememberMe(checked)
                    if (!checked) {
                      localStorage.removeItem(REMEMBERED_USERNAME_KEY)
                    }
                  }}
                />
                <span>Remember me</span>
              </label>

              <Button type="submit" disabled={loginLoading} className="login-submit-btn">
                {loginLoading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </div>
        </main>
      </div>
    )
  }

  const tabs = [
    { id: 'home', label: 'Home', icon: '🏠' },
    ...(currentUser?.role === 'administrator' ? [
      { id: 'members', label: 'Family Members', icon: '👨‍👩‍👧‍👦', count: members.length },
      { id: 'add-member', label: 'Add Member', icon: '➕' },
    ] : []),
    { id: 'movies', label: 'Movies', icon: '🎬', count: moviesCount },
    { id: 'storage', label: 'Storage', icon: '📁', count: filePagination.total },
    { id: 'shared', label: 'Shared', icon: '👥', count: sharedCount },
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ]

  return (
    <AppLayout
      currentUser={currentUser}
      membersCount={members.length}
      filesCount={filePagination.total}
      usersCount={users.length}
      onLogout={handleLogout}
      onUserUpdate={setUser}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      backgroundImage={customBackground || homepageImage}
    >
      <Toaster />
      {error && <div className="error-message">{error}</div>}
      {userSuccessMessage && <div className="success-message">{userSuccessMessage}</div>}

      {activeTab === 'home' && <section className="homepage" aria-label={`${homeTitle} home`}>
        <div className="home-hero-copy">
          <span className="home-kicker">YOUR FAMILY, IN ONE PLACE</span>
          <h1>{homeTitle}</h1>
          <p className="home-intro">{homeDescription}</p>
          <div className="home-feature-grid">
            <article className="home-feature"><span>📁</span><div><h2>Shared storage</h2><p>Keep family files and important documents together.</p></div></article>
            <article className="home-feature"><span>🎬</span><div><h2>Family movies</h2><p>Save and revisit the videos that bring everyone together.</p></div></article>
            <article className="home-feature"><span>👨‍👩‍👧‍👦</span><div><h2>One family space</h2><p>Organize family members and share a home base.</p></div></article>
          </div>
        </div>
      </section>}
      <AddFamilyMember
        visible={currentUser?.role === 'administrator' && (activeTab === 'all' || activeTab === 'add-member')}
        form={form} onChange={handleChange} onSubmit={handleSubmit} saving={saving}
      />
      <Families
        visible={currentUser?.role === 'administrator' && (activeTab === 'all' || activeTab === 'members')}
        members={members} loading={loading} onRefresh={() => { setLoading(true); loadMembers() }}
        onOpenAccount={openAccount} onDelete={handleDelete}
        accountMember={accountMember} accountEditable={accountEditable} setAccountEditable={setAccountEditable}
        setAccountMember={setAccountMember} accountSaving={accountSaving} onSaveAccount={saveAccount}
        onResetPassword={resetAccountPassword}
      />
      <Movies
        visible={activeTab === 'all' || activeTab === 'movies'}
        currentUser={currentUser}
        onCountChange={setMoviesCount}
      />
      <Shared
        visible={activeTab === 'all' || activeTab === 'shared'}
        currentUser={currentUser}
        onCountChange={setSharedCount}
        onGetDownloadUrl={getDownloadUrl}
      />
      <Directories
        key={currentFolder}
        visible={activeTab === 'all' || activeTab === 'storage'} files={files} folders={folders}
        currentFolder={currentFolder} setCurrentFolder={setCurrentFolder} filesLoading={filesLoading}
        setFilesLoading={setFilesLoading} loadFiles={loadFiles} error={error}
        pagination={filePagination} page={filePage} limit={fileLimit} onLimitChange={handleFileLimitChange} search={fileSearch}
        onSearchChange={handleFileSearch} fileFormat={fileFormat}
        onFileFormatChange={handleFileFormatChange} fileSizeOrder={fileSizeOrder}
        onFileSizeOrderChange={handleFileSizeOrderChange} onPageChange={handleFilePageChange}
        onGetDownloadUrl={getDownloadUrl}
        showNoteModal={showNoteModal} textFile={noteFile} textContent={noteContent}
        setTextContent={setNoteContent} isTextEditing={noteEditing} setTextEditing={setNoteEditing}
        isTextSaving={noteSaving} onUpdateNote={handleUpdateNote}
        onCloseTextFile={() => {
          setShowNoteModal(false);
          setNoteEditing(false);
        }}
        selectedFiles={selectedFiles} setSelectedFiles={setSelectedFiles} uploading={uploading}
        uploadProgress={uploadProgress} fileInputRef={fileInputRef} onUpload={handleFileUpload}
        uploadConflicts={uploadConflicts} onResolveUploadConflict={(action) => handleFileUpload(null, action)}
        onCancelUploadConflict={() => setUploadConflicts(null)}
        onCreateFolder={handleCreateFolder} onCreateNote={handleCreateNote} onOpenTextFile={openTextFile}
        onUpdateNote={handleUpdateNote}
        onDeleteFolder={handleFolderDelete} onDeleteFile={handleFileDelete} formatFileSize={formatFileSize}
        formatFileType={formatFileType} isVideoFile={isVideoFile}
        storageInfo={storageInfo}
        currentUser={currentUser}
      />
      <Settings
        visible={activeTab === 'all' || activeTab === 'settings'}
        theme={theme}
        onThemeChange={handleThemeChange}
        customBackground={customBackground}
        onApplyBackground={handleApplyBackground}
        onResetBackground={handleResetBackground}
        defaultBackground={homepageImage}
        homeTitle={homeTitle}
        homeDescription={homeDescription}
        defaultHomeTitle={DEFAULT_HOME_TITLE}
        defaultHomeDescription={DEFAULT_HOME_DESCRIPTION}
        onSaveHomeCaption={handleSaveHomeCaption}
        onResetHomeCaption={handleResetHomeCaption}
      />
      {/* Storage UI is encapsulated in Directories. */}
    </AppLayout>
  )
}

export default function App() {
  const pathname = window.location.pathname.replace(/\/$/, '')
  const isGuestMoviesRoute =
    pathname === '/guest/movies' ||
    pathname.endsWith('/guest/movies') ||
    pathname === '/guest/movie' ||
    pathname.endsWith('/guest/movie')

  if (isGuestMoviesRoute) return <GuestMoviesPage />
  return <MainApp />
}

