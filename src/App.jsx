
import { useEffect, useState, useRef } from 'react'
import { ChevronDown, FileText, FolderPlus, RefreshCw, Upload } from 'lucide-react'
import AppLayout from './components/layouts/AppLayout'
import './App.css'
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

const emptyForm = {
  first_name: '',
  last_name: '',
  relationship: '',
  birth_date: '',
  contact_number: '',
  username: '',
  password: '',
  role: 'standard',
}

const emptyUserForm = {
  username: '',
  password: '',
  name: '',
  role: 'standard',
}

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

function formatSpeed(bytesPerSecond) {
  if (!bytesPerSecond || bytesPerSecond <= 0) return '0 KB/s'
  const kb = bytesPerSecond / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB/s`
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB/s`
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('kindrive_token') || localStorage.getItem('famden_token') || localStorage.getItem('homenest_token') || '')
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('kindrive_user') || localStorage.getItem('famden_user') || localStorage.getItem('homenest_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState('')

  const [members, setMembers] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // User management (admin)
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [userForm, setUserForm] = useState(emptyUserForm)
  const [creatingUser, setCreatingUser] = useState(false)
  const [userSuccessMessage, setUserSuccessMessage] = useState('')
  const [accountMember, setAccountMember] = useState(null)
  const [accountEditable, setAccountEditable] = useState(false)
  const [accountSaving, setAccountSaving] = useState(false)
  // const [showUserPanel, setShowUserPanel] = useState(false)

  const [files, setFiles] = useState([])
  const [folders, setFolders] = useState([])
  const [currentFolder, setCurrentFolder] = useState('')
  const [filesLoading, setFilesLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState([])
  const [previewFile, setPreviewFile] = useState(null)
  const [fileSearch, setFileSearch] = useState('')
  const [fileTypeFilter, setFileTypeFilter] = useState('all')
  const [filePage, setFilePage] = useState(1)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [showFolderForm, setShowFolderForm] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [showStorageMenu, setShowStorageMenu] = useState(false)
  const [showNoteModal, setShowNoteModal] = useState(false)
  const [noteName, setNoteName] = useState('note.txt')
  const [noteContent, setNoteContent] = useState('')
  const [noteFile, setNoteFile] = useState(null)
  const [noteEditing, setNoteEditing] = useState(false)
  const [noteSaving, setNoteSaving] = useState(false)
  const [folderMenu, setFolderMenu] = useState(null)
  const [renameFolder, setRenameFolder] = useState(null)
  const [renameName, setRenameName] = useState('')
  const [renaming, setRenaming] = useState(false)
  const fileInputRef = useRef(null)

  const [activeTab, setActiveTab] = useState('all')

  function handleLogout() {
    localStorage.removeItem('kindrive_token')
    localStorage.removeItem('kindrive_user')
    localStorage.removeItem('famden_token')
    localStorage.removeItem('famden_user')
    localStorage.removeItem('homenest_token')
    localStorage.removeItem('homenest_user')
    setToken('')
    setCurrentUser(null)
    setMembers([])
    setFiles([])
    setFolders([])
    setCurrentFolder('')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || 'Login failed')
      }

      setToken(data.token)
      setCurrentUser(data.user)
      localStorage.setItem('kindrive_token', data.token)
      localStorage.setItem('kindrive_user', JSON.stringify(data.user))
      setLoginForm({ username: '', password: '' })
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setLoginLoading(false)
    }
  }

  const authHeaders = {
    Authorization: token ? `Basic ${token}` : '',
  }

  async function loadFiles(folderPath = currentFolder) {
    if (!token) return
    try {
      const response = await fetch(`/api/files/browse?folder=${encodeURIComponent(folderPath)}`, {
        headers: authHeaders,
      })
      if (response.status === 401) {
        handleLogout()
        return
      }
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Failed to load storage.')
      }
      const data = await response.json()
      setFiles(data.files)
      setFolders(data.folders)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Failed to load storage.')
    } finally {
      setFilesLoading(false)
    }
  }

  async function handleCreateFolder(event) {
    event.preventDefault()
    const name = folderName.trim()
    if (!name) return

    try {
      setError('')
      const response = await fetch('/api/files/folders', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, parent: currentFolder }),
      })
      const data = await response.json()

      if (response.status === 401) {
        handleLogout()
        return
      }
      if (!response.ok) {
        throw new Error(data.message || 'Failed to create folder.')
      }

      setFolderName('')
      setShowFolderForm(false)
      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to create folder.')
    }
  }

  async function handleCreateNote(event) {
    event.preventDefault()
    const name = noteName.trim()
    if (!name) return
    const fileName = name.toLowerCase().endsWith('.txt') ? name : `${name}.txt`

    try {
      setError('')
      const formData = new FormData()
      formData.append('folder', currentFolder)
      formData.append('files', new File([noteContent], fileName, { type: 'text/plain' }))
      const response = await fetch('/api/files', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      })
      const data = await response.json()
      if (response.status === 401) return handleLogout()
      if (!response.ok) throw new Error(data.message || 'Failed to create note.')
      setShowStorageMenu(false)
      setShowNoteModal(false)
      setNoteName('note.txt')
      setNoteContent('')
      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to create note.')
    }
  }

  async function openTextFile(file) {
    try {
      const response = await fetch(`${file.url}&token=${encodeURIComponent(token)}`)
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
      const response = await fetch('/api/files/item', {
        method: 'PATCH',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: noteFile.path, content: noteContent }),
      })
      const data = await response.json()
      if (response.status === 401) return handleLogout()
      if (!response.ok) throw new Error(data.message || 'Failed to update note.')
      setNoteEditing(false)
      setShowNoteModal(false)
      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to update note.')
    } finally {
      setNoteSaving(false)
    }
  }

  async function handleRenameFolder(folder) {
    setFolderMenu(null)
    setRenameFolder(folder)
    setRenameName(folder.name)
  }

  async function submitRenameFolder(event) {
    event.preventDefault()
    const name = renameName.trim()
    if (!renameFolder || !name || name === renameFolder.name) return
    setRenaming(true)
    try {
      const response = await fetch('/api/files/folders', {
        method: 'PATCH',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: renameFolder.path, name }),
      })
      const data = await response.json()
      if (response.status === 401) return handleLogout()
      if (!response.ok) throw new Error(data.message || 'Failed to rename folder.')
      setRenameFolder(null)
      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to rename folder.')
    } finally {
      setRenaming(false)
    }
  }

  async function handleFolderDelete(folder) {
    if (!window.confirm(`Delete folder "${folder.name}" and all of its contents?`)) return
    try {
      const response = await fetch(`/api/files/folders?path=${encodeURIComponent(folder.path)}`, {
        method: 'DELETE',
        headers: authHeaders,
      })
      const data = await response.json()
      if (response.status === 401) return handleLogout()
      if (!response.ok) throw new Error(data.message || 'Failed to delete folder.')
      setFolderMenu(null)
      await loadFiles(currentFolder)
    } catch (err) {
      setError(err.message || 'Failed to delete folder.')
    }
  }

  function handleFileUpload(event) {
    event.preventDefault()
    if (selectedFiles.length === 0) return

    setUploading(true)
    setError('')
    const totalSize = selectedFiles.reduce((total, file) => total + file.size, 0)
    setUploadProgress({ loaded: 0, total: totalSize, percentage: 0, speed: 0 })

    const formData = new FormData()
    formData.append('folder', currentFolder)
    selectedFiles.forEach((file) => formData.append('files', file))

    const xhr = new XMLHttpRequest()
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
        setSelectedFiles([])
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        await loadFiles(currentFolder)
      } else {
        setError(data.message || `Upload failed with status ${xhr.status}`)
      }
    }

    xhr.onerror = () => {
      setUploading(false)
      setUploadProgress(null)
      setError('File upload failed due to a network error.')
    }

    xhr.open('POST', '/api/files')
    if (token) {
      xhr.setRequestHeader('Authorization', `Basic ${token}`)
    }
    xhr.send(formData)
  }

  async function handleFileDelete(file) {
    if (!window.confirm(`Delete "${file.name}"?`)) return

    try {
      setError('')
      const response = await fetch(`/api/files/item?path=${encodeURIComponent(file.path)}`, {
        method: 'DELETE',
        headers: authHeaders,
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete file.')
      }

      setFiles((previous) => previous.filter((item) => item.path !== file.path))
    } catch (err) {
      setError(err.message || 'Failed to delete file.')
    }
  }

  async function loadUsers() {
    if (!token) return
    setUsersLoading(true)
    try {
      const response = await fetch('/api/users', {
        headers: authHeaders,
      })
      if (response.status === 401) {
        handleLogout()
        return
      }
      if (response.ok) {
        setUsers(await response.json())
      }
    } catch (err) {
      console.error('Failed to load users:', err)
    } finally {
      setUsersLoading(false)
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault()
    setError('')
    setUserSuccessMessage('')
    setCreatingUser(true)

    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify(userForm),
      })

      const data = await response.json()
      if (response.status === 401) {
        handleLogout()
        return
      }

      if (!response.ok) {
        throw new Error(data.message || 'Failed to create user.')
      }

      setUserSuccessMessage(`User "${data.user.username}" created successfully!`)
      setUserForm(emptyUserForm)
      await loadUsers()
    } catch (err) {
      setError(err.message || 'Failed to create user.')
    } finally {
      setCreatingUser(false)
    }
  }

  async function handleDeleteUser(userId) {
    if (!window.confirm('Delete this user?')) return
    setError('')
    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'DELETE',
        headers: authHeaders,
      })
      const data = await response.json()
      if (response.status === 401) {
        handleLogout()
        return
      }
      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete user.')
      }
      await loadUsers()
      await loadMembers()
    } catch (err) {
      setError(err.message || 'Failed to delete user.')
    }
  }

  async function loadMembers() {
    if (!token) return
    try {
      setError('')

      const response = await fetch('/api/family-members', {
        headers: authHeaders,
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      if (!response.ok) {
        throw new Error('Failed to load family members.')
      }

      setMembers(await response.json())
    } catch (err) {
      setError(err.message || 'Cannot connect to KinDrive API.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) {
      if (currentUser?.role === 'administrator') loadMembers()
      loadFiles()
      loadUsers()
    } else {
      setLoading(false)
      setFilesLoading(false)
      setUsers([])
    }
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
      const response = await fetch('/api/family-members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          first_name: form.first_name,
          last_name: form.last_name,
          relationship: form.relationship || null,
          birth_date: form.birth_date || null,
          contact_number: form.contact_number || null,
          username: form.username,
          password: form.password,
          role: form.role,
        }),
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.message || 'Failed to add family member.')
      }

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
    if (!window.confirm('Delete this family member?')) return

    try {
      setError('')

      const response = await fetch(`/api/family-members/${id}`, {
        method: 'DELETE',
        headers: authHeaders,
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.message || 'Failed to delete member.')
      }

      setMembers((previous) =>
        previous.filter((member) => member.id !== id)
      )
    } catch (err) {
      setError(err.message || 'Failed to delete member.')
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
      const response = await fetch(`/api/family-members/${accountMember.id}/account`, {
        method: 'PUT',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: accountMember.account_username,
          name: accountMember.account_name,
          role: accountMember.account_role,
        }),
      })
      const data = await response.json()
      if (response.status === 401) {
        handleLogout()
        return
      }
      if (!response.ok) throw new Error(data.message || 'Failed to update account.')
      setMembers((previous) => previous.map((member) => member.id === accountMember.id
        ? { ...member, user_username: data.username, user_name: data.name, user_role: data.role }
        : member))
      setAccountMember(null)
      setUserSuccessMessage('Account updated successfully.')
    } catch (err) {
      setError(err.message || 'Failed to update account.')
    } finally {
      setAccountSaving(false)
    }
  }

  if (!token) {
    return (
      <main className="app login-container">
        <div className="login-card">
          <p className="eyebrow">WELCOME TO</p>
          <h1>KinDrive</h1>
          <p className="subtitle">Sign in to access your family space & storage</p>

          {loginError && <div className="error-message">{loginError}</div>}

          <form onSubmit={handleLogin} className="login-form">
            <label>
              Username
              <input
                type="text"
                value={loginForm.username}
                onChange={(e) => setLoginForm((prev) => ({ ...prev, username: e.target.value }))}
                required
                autoFocus
                placeholder="Enter username"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm((prev) => ({ ...prev, password: e.target.value }))}
                required
                placeholder="Enter password"
              />
            </label>

            <button type="submit" disabled={loginLoading} className="login-submit-btn">
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>
      </main>
    )
  }

  const tabs = [
    ...(currentUser?.role === 'administrator' ? [
      { id: 'members', label: 'Family Members', icon: '👨‍👩‍👧‍👦', count: members.length },
      { id: 'add-member', label: 'Add Member', icon: '➕' },
    ] : []),
    { id: 'storage', label: 'Storage', icon: '📁', count: files.length },
  ]

  const fileTypes = [...new Set(files.map((file) => formatFileType(file)))].sort()
  const matchingFiles = files.filter((file) => {
    const matchesName = file.name.toLowerCase().includes(fileSearch.toLowerCase())
    const matchesType = fileTypeFilter === 'all' || formatFileType(file) === fileTypeFilter
    return matchesName && matchesType
  })
  const filesPerPage = 10
  const totalFilePages = Math.max(1, Math.ceil(matchingFiles.length / filesPerPage))
  const visibleFiles = matchingFiles.slice((filePage - 1) * filesPerPage, filePage * filesPerPage)

  return (
    <AppLayout
      currentUser={currentUser}
      membersCount={members.length}
      filesCount={files.length}
      usersCount={users.length}
      onLogout={handleLogout}
      // showUserPanel={showUserPanel}
      // onToggleUserPanel={() => setShowUserPanel((prev) => !prev)}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {error && <div className="error-message">{error}</div>}
      {userSuccessMessage && <div className="success-message">{userSuccessMessage}</div>}

      {/* Admin User Management Section */}
      {/* {currentUser?.role === 'administrator' && showUserPanel && (
        <section className="panel user-management-panel">
          <div className="section-heading">
            <h2>User Management (Admin)</h2>
            <button
              type="button"
              className="secondary-button"
              onClick={loadUsers}
              disabled={usersLoading}
            >
              Refresh Users
            </button>
          </div>

          <form onSubmit={handleCreateUser} className="create-user-form">
            <div className="form-grid">
              <label>
                Username *
                <input
                  name="username"
                  value={userForm.username}
                  onChange={(e) => setUserForm((prev) => ({ ...prev, username: e.target.value }))}
                  required
                  placeholder="e.g. maria"
                />
              </label>

              <label>
                Password *
                <input
                  type="password"
                  name="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm((prev) => ({ ...prev, password: e.target.value }))}
                  required
                  placeholder="Min 4 chars"
                />
              </label>

              <label>
                Full / Display Name
                <input
                  name="name"
                  value={userForm.name}
                  onChange={(e) => setUserForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Maria Clara"
                />
              </label>

              <label>
                Role
                <select
                  name="role"
                  value={userForm.role}
                  onChange={(e) => setUserForm((prev) => ({ ...prev, role: e.target.value }))}
                >
                  <option value="standard">Standard (Family Member)</option>
                  <option value="administrator">Administrator (Family Head)</option>
                </select>
              </label>
            </div>

            <button type="submit" disabled={creatingUser} className="primary-button">
              {creatingUser ? 'Creating...' : '+ Create New User'}
            </button>
          </form>

          <div className="users-list-wrapper">
            <h3>Existing Users ({users.length})</h3>
            {usersLoading ? (
              <p className="empty-state">Loading users...</p>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Username</th>
                      <th>Display Name</th>
                      <th>Role</th>
                      <th>Created</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.username}</strong></td>
                        <td>{u.name || '—'}</td>
                        <td>
                          <span className={`role-badge ${u.role}`}>
                            {u.role}
                          </span>
                        </td>
                        <td>{new Date(u.created_at).toLocaleDateString()}</td>
                        <td>
                          {u.id !== currentUser.id && (
                            <button
                              type="button"
                              className="delete-button"
                              onClick={() => handleDeleteUser(u.id)}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )} */}

      {currentUser?.role === 'administrator' && (activeTab === 'all' || activeTab === 'add-member') && (
        <section className="panel add-member-panel">
          <div className="section-heading">
            <h2>Add a Family Member</h2>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-section-label">👤 Member Information</div>
            <div className="form-grid">
              <label>
                First name *
                <input
                  name="first_name"
                  value={form.first_name}
                  onChange={handleChange}
                  required
                  maxLength={100}
                  placeholder="Juan"
                />
              </label>

              <label>
                Last name *
                <input
                  name="last_name"
                  value={form.last_name}
                  onChange={handleChange}
                  required
                  maxLength={100}
                  placeholder="Dela Cruz"
                />
              </label>

              <label>
                Relationship
                <input
                  name="relationship"
                  value={form.relationship}
                  onChange={handleChange}
                  maxLength={50}
                  placeholder="Father, Mother, Child..."
                />
              </label>

              <label>
                Birth date
                <input
                  type="date"
                  name="birth_date"
                  value={form.birth_date}
                  onChange={handleChange}
                />
              </label>

              <label className="full-width">
                Contact number
                <input
                  type="tel"
                  name="contact_number"
                  value={form.contact_number}
                  onChange={handleChange}
                  maxLength={30}
                  placeholder="09XXXXXXXXX"
                />
              </label>
            </div>

            <div className="form-section-label form-section-label--account">🔐 Account Setup</div>
            <div className="form-grid">
              <label>
                Username *
                <input
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  required
                  maxLength={50}
                  placeholder="e.g. juan.delacruz"
                  autoComplete="new-password"
                />
              </label>

              <label>
                Password *
                <input
                  type="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  required
                  minLength={4}
                  placeholder="Min. 4 characters"
                  autoComplete="new-password"
                />
              </label>

              <label className="full-width">
                Role
                <div className="role-selector">
                  <label className={`role-option ${form.role === 'administrator' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="role"
                      value="administrator"
                      checked={form.role === 'administrator'}
                      onChange={handleChange}
                    />
                    <span className="role-option-icon">👑</span>
                    <span className="role-option-content">
                      <span className="role-option-title">Administrator</span>
                      <span className="role-option-desc">Family Head — full access</span>
                    </span>
                  </label>

                  <label className={`role-option ${form.role === 'standard' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="role"
                      value="standard"
                      checked={form.role === 'standard'}
                      onChange={handleChange}
                    />
                    <span className="role-option-icon">👤</span>
                    <span className="role-option-content">
                      <span className="role-option-title">Standard</span>
                      <span className="role-option-desc">Family Member — regular access</span>
                    </span>
                  </label>
                </div>
              </label>
            </div>

            <button type="submit" disabled={saving} className="submit-member-btn">
              {saving ? 'Adding...' : '+ Add Family Member'}
            </button>
          </form>
        </section>
      )}

      {currentUser?.role === 'administrator' && (activeTab === 'all' || activeTab === 'members') && (
        <section className="panel">
          <div className="section-heading">
            <h2>Family members</h2>
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setLoading(true)
                loadMembers()
              }}
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="empty-state">Loading family members...</p>
          ) : members.length === 0 ? (
            <p className="empty-state">
              No family members yet. Add your first member above.
            </p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Relationship</th>
                    <th>Aligned User</th>
                    <th>Birth date</th>
                    <th>Contact</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <strong>{member.first_name} {member.last_name}</strong>
                      </td>
                      <td>{member.relationship || '—'}</td>
                      <td>
                        {member.user_username ? (
                          <div className="member-account-info">
                            <span className="aligned-user-tag">
                              @{member.user_username}
                            </span>
                            <span className={`role-badge ${member.user_role}`}>
                              {member.user_role === 'administrator' ? '👑 Family Head' : '👤 Member'}
                            </span>
                          </div>
                        ) : (
                          <span className="unlinked-tag">—</span>
                        )}
                      </td>
                      <td>{member.birth_date || '—'}</td>
                      <td>{member.contact_number || '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="secondary-button mx-2"
                          onClick={() => openAccount(member)}
                          disabled={!member.user_username}
                        >
                          View Account
                        </button>
                        <button
                          type="button"
                          className="delete-button"
                          onClick={() => handleDelete(member.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {accountMember && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setAccountMember(null)}>
          <section className="account-modal" role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">ACCOUNT INFORMATION</p>
                <h2 id="account-modal-title">{accountMember.first_name} {accountMember.last_name}</h2>
              </div>
              <button type="button" className="modal-close-button" onClick={() => setAccountMember(null)} aria-label="Close">×</button>
            </div>
            <div className="edit-switch">

            </div>
            <div className="flex items-center space-x-2">
              <Switch id="airplane-mode" />
              <Label htmlFor="airplane-mode">Airplane Mode</Label>
            </div>
            {/* <label className="edit-switch">
              <input type="checkbox" checked={accountEditable} onChange={(event) => setAccountEditable(event.target.checked)} />
              <span>{accountEditable ? 'Editable' : 'Read only'}</span>
            </label> */}
            <div className="form-grid account-form-grid">
              <label>Username<input value={accountMember.account_username} disabled={!accountEditable} onChange={(event) => setAccountMember((previous) => ({ ...previous, account_username: event.target.value }))} /></label>
              <label>Display name<input value={accountMember.account_name} disabled={!accountEditable} onChange={(event) => setAccountMember((previous) => ({ ...previous, account_name: event.target.value }))} /></label>
              <label>Role<select value={accountMember.account_role} disabled={!accountEditable} onChange={(event) => setAccountMember((previous) => ({ ...previous, account_role: event.target.value }))}><option value="standard">Standard</option><option value="administrator">Administrator</option></select></label>
            </div>
            {accountEditable && <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setAccountEditable(false)}>Cancel</button><button type="button" className="primary-button" onClick={saveAccount} disabled={accountSaving}>{accountSaving ? 'Saving...' : 'Save changes'}</button></div>}
          </section>
        </div>
      )}

      {(activeTab === 'all' || activeTab === 'storage') && (
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Storage ({files.length} {files.length === 1 ? 'file' : 'files'})</h2>
              <nav className="storage-breadcrumbs" aria-label="Storage location">
                <button
                  type="button"
                  className="breadcrumb-button"
                  onClick={() => {
                    setCurrentFolder('')
                    setFilesLoading(true)
                    loadFiles('')
                  }}
                >
                  Storage
                </button>
                {currentFolder.split('/').filter(Boolean).map((segment, index, segments) => {
                  const path = segments.slice(0, index + 1).join('/')
                  return (
                    <span className="breadcrumb-part" key={path}>
                      <span aria-hidden="true">/</span>
                      <button
                        type="button"
                        className="breadcrumb-button"
                        onClick={() => {
                          setCurrentFolder(path)
                          setFilesLoading(true)
                          loadFiles(path)
                        }}
                      >
                        {segment}
                      </button>
                    </span>
                  )
                })}
              </nav>
            </div>
            <div className="storage-actions">
              <div className="storage-menu">
                <button
                  type="button"
                  className="secondary-button storage-menu-trigger"
                  aria-expanded={showStorageMenu}
                  onClick={() => setShowStorageMenu((shown) => !shown)}
                >
                  Actions <ChevronDown size={15} aria-hidden="true" />
                </button>
                {showStorageMenu && (
                  <div className="storage-menu-dropdown">
                    <button type="button" onClick={() => { setShowFolderForm((shown) => !shown); setFolderName(''); setShowStorageMenu(false) }}>
                      <FolderPlus size={16} aria-hidden="true" />
                      {showFolderForm ? 'Cancel folder' : 'New folder'}
                    </button>
                    <button type="button" onClick={() => { setNoteFile(null); setNoteEditing(true); setShowNoteModal(true); setShowStorageMenu(false) }}>
                      <FileText size={16} aria-hidden="true" />
                      Create note (.txt)
                    </button>
                    <button type="button" onClick={() => { setFilesLoading(true); loadFiles(currentFolder); setShowStorageMenu(false) }}>
                      <RefreshCw size={16} aria-hidden="true" />
                      Refresh
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {showNoteModal && (
            <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowNoteModal(false)}>
              <section className="account-modal note-modal" role="dialog" aria-modal="true" aria-labelledby="create-note-title">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">NEW TEXT FILE</p>
                    <h2 id="create-note-title">{noteFile ? noteFile.name : 'Create note'}</h2>
                  </div>
                  <button type="button" className="modal-close-button" onClick={() => setShowNoteModal(false)} aria-label="Close">×</button>
                </div>
                {noteFile && (
                  <div className="edit-switch">
                    <Switch id="note-edit-switch" checked={noteEditing} onCheckedChange={setNoteEditing} />
                    <Label htmlFor="note-edit-switch">{noteEditing ? 'Editing enabled' : 'Read only'}</Label>
                  </div>
                )}
                <form onSubmit={noteFile ? handleUpdateNote : handleCreateNote}>
                  <label className="note-field">
                    File name
                    <input value={noteName} onChange={(event) => setNoteName(event.target.value)} placeholder="note.txt" autoFocus required readOnly={Boolean(noteFile)} />
                  </label>
                  <label className="note-field">
                    Note
                    <textarea value={noteContent} onChange={(event) => setNoteContent(event.target.value)} placeholder="Write your note here..." rows={10} readOnly={Boolean(noteFile) && !noteEditing} />
                  </label>
                  <div className="modal-actions">
                    <button type="button" className="secondary-button" onClick={() => setShowNoteModal(false)}>Close</button>
                    {(!noteFile || noteEditing) && <button type="submit" className="primary-button" disabled={noteSaving}>{noteSaving ? 'Saving...' : noteFile ? 'Save update' : 'Create note'}</button>}
                  </div>
                </form>
              </section>
            </div>
          )}

          {showFolderForm && (
            <form onSubmit={handleCreateFolder} className="create-folder-form">
              <p className="create-folder-label" >New folder name</p>
              <div className='create-folder-field'>
                <input
                  id="new-folder-name"
                  type="text"
                  value={folderName}
                  onChange={(event) => setFolderName(event.target.value)}
                  autoFocus
                  required
                />
                <button type="submit" disabled={!folderName.trim()}>
                  Create Folder
                </button>
              </div>
            </form>
          )}

          <form onSubmit={handleFileUpload} className="upload-form">
            <p className="upload-location">
              Uploading to: <strong>/{currentFolder || 'Storage'}</strong>
            </p>
            <div className="file-upload-row">
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                multiple
              />
              <button type="submit" disabled={selectedFiles.length === 0 || uploading}>
                <Upload size={16} aria-hidden="true" />
                {uploading ? 'Uploading...' : 'Upload file'}
              </button>
            </div>

            {uploadProgress && (
              <div className="upload-progress-container">
                <div className="upload-progress-info">
                  <span>
                    Uploading: {uploadProgress.percentage}%
                    {uploadProgress.speed > 0 && (
                      <span className="upload-speed"> · {formatSpeed(uploadProgress.speed)}</span>
                    )}
                  </span>
                  <span>
                    {formatFileSize(uploadProgress.loaded)} / {formatFileSize(uploadProgress.total)}
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${uploadProgress.percentage}%` }}
                  />
                </div>
              </div>
            )}
          </form>

          {filesLoading ? (
            <p className="empty-state">Loading storage...</p>
          ) : (
            <>
              {folders.length > 0 && (
                <div className="folder-grid">
                  {folders.map((folder) => (
                    <button
                      type="button"
                      className="folder-card"
                      key={folder.path}
                      onContextMenu={(event) => {
                        event.preventDefault()
                        setFolderMenu({ x: event.clientX, y: event.clientY, folder })
                      }}
                      onClick={() => {
                        setCurrentFolder(folder.path)
                        setFilesLoading(true)
                        loadFiles(folder.path)
                      }}
                    >
                      <span className="folder-icon" aria-hidden="true">📁</span>
                      <span className="folder-name">{folder.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {folderMenu && (
                <div
                  className="folder-context-menu"
                  style={{ left: folderMenu.x, top: folderMenu.y }}
                  onMouseLeave={() => setFolderMenu(null)}
                >
                  <button type="button" onClick={() => handleRenameFolder(folderMenu.folder)}>Rename</button>
                  <button type="button" className="context-delete" onClick={() => handleFolderDelete(folderMenu.folder)}>Delete</button>
                </div>
              )}

              {renameFolder && (
                <div className="modal-backdrop" role="presentation">
                  <section className="account-modal rename-modal" role="dialog" aria-modal="true" aria-labelledby="rename-folder-title">
                    <div className="section-heading">
                      <div>
                        <p className="eyebrow">FOLDER ACTION</p>
                        <h2 id="rename-folder-title">Rename folder</h2>
                      </div>
                      <button type="button" className="modal-close-button" onClick={() => setRenameFolder(null)} aria-label="Close">×</button>
                    </div>
                    <form onSubmit={submitRenameFolder}>
                      <label htmlFor="rename-folder-name">Folder name
                        <input id="rename-folder-name" value={renameName} onChange={(event) => setRenameName(event.target.value)} autoFocus required />
                      </label>
                      <div className="modal-actions">
                        <button type="button" className="secondary-button" onClick={() => setRenameFolder(null)}>Cancel</button>
                        <button type="submit" className="primary-button" disabled={renaming || !renameName.trim() || renameName.trim() === renameFolder.name}>{renaming ? 'Renaming...' : 'Rename folder'}</button>
                      </div>
                    </form>
                  </section>
                </div>
              )}

              {files.length > 0 && (
                <div className="file-table-filters mt-4">
                  <input
                    type="search"
                    value={fileSearch}
                    placeholder="Search file name"
                    aria-label="Search file name"
                    onChange={(event) => {
                      setFileSearch(event.target.value)
                      setFilePage(1)
                    }}
                  />
                  <select
                    value={fileTypeFilter}
                    aria-label="Filter by file type"
                    onChange={(event) => {
                      setFileTypeFilter(event.target.value)
                      setFilePage(1)
                    }}
                  >
                    <option value="all">All types</option>
                    {fileTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
              )}

              {visibleFiles.length > 0 ? (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>File Name</th>
                        <th>Type</th>
                        <th>Size</th>
                        <th>Uploaded</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleFiles.map((file) => (
                        <tr key={file.path}>
                          <td>
                            <a
                              href={`${file.url}&token=${encodeURIComponent(token)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="file-link"
                            >
                              {file.name}
                            </a>
                          </td>
                          <td>{formatFileType(file)}</td>
                          <td>{formatFileSize(file.size)}</td>
                          <td>
                            {file.updated_at
                              ? new Date(file.updated_at).toLocaleDateString()
                              : '—'}
                          </td>
                          <td>
                            <div className="table-actions">
                              {isVideoFile(file) && (
                                <button
                                  type="button"
                                  className="secondary-button download-btn"
                                  onClick={() => setPreviewFile(file)}
                                >
                                  Play
                                </button>
                              )}
                              {file.name.toLowerCase().endsWith('.txt') && (
                                <button type="button" className="secondary-button download-btn" onClick={() => openTextFile(file)}>
                                  View
                                </button>
                              )}
                              <a
                                href={`${file.url}&download=true&token=${encodeURIComponent(token)}`}
                                className="secondary-button download-btn"
                                download
                              >
                                Download
                              </a>
                              <button
                                type="button"
                                className="delete-button"
                                onClick={() => handleFileDelete(file)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {totalFilePages > 1 && (
                    <div className="file-pagination">
                      <button type="button" className="secondary-button" disabled={filePage === 1} onClick={() => setFilePage((page) => page - 1)}>Previous</button>
                      <span>Page {Math.min(filePage, totalFilePages)} of {totalFilePages}</span>
                      <button type="button" className="secondary-button" disabled={filePage >= totalFilePages} onClick={() => setFilePage((page) => page + 1)}>Next</button>
                    </div>
                  )}
                </div>
              ) : files.length > 0 ? (
                <p className="empty-state">No files match your search or type filter.</p>
              ) : folders.length === 0 ? (
                <p className="empty-state">
                  {currentFolder
                    ? 'This folder is empty. Upload a file or create a subfolder.'
                    : 'No files or folders yet. Create a folder or upload a file above.'}
                </p>
              ) : null}

              {previewFile && (
                <div
                  className="modal-backdrop"
                  role="presentation"
                  onMouseDown={(event) => event.target === event.currentTarget && setPreviewFile(null)}
                >
                  <section className="account-modal video-preview-modal" role="dialog" aria-modal="true" aria-labelledby="video-preview-title">
                    <div className="modal-actions">
                      <h2 id="video-preview-title">{previewFile.name}</h2>
                      <button type="button" className="modal-close-button" onClick={() => setPreviewFile(null)} aria-label="Close">×</button>
                    </div>
                    <video
                      className="video-preview"
                      controls
                      autoPlay
                      src={`${previewFile.url}&token=${encodeURIComponent(token)}`}
                    >
                      Your browser does not support video playback.
                    </video>
                  </section>
                </div>
              )}
            </>
          )}
        </section>
      )}

    </AppLayout>
  )
}

export default App
