
import { useEffect, useState, useRef } from 'react'
import AppLayout from './components/layouts/AppLayout'
import { Button } from "@/components/ui/button"
import Families from './features/families/Families'
import AddFamilyMember from './features/families/AddFamilyMember'
import Directories from './features/directories/Directories'
import './App.css'
import { ChevronDown, FileText, FolderPlus, RefreshCw, Upload } from 'lucide-react'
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
  const [uploadConflicts, setUploadConflicts] = useState(null)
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

  async function handleCreateFolder(folderNameToCreate) {
    const name = folderNameToCreate.trim()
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
      const response = await fetch('/api/files', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      })
      const data = await response.json()
      if (response.status === 401) return handleLogout()
      if (!response.ok) throw new Error(data.message || 'Failed to create note.')
      setShowStorageMenu(false)
      await loadFiles(targetFolder)
      return true
    } catch (err) {
      setError(err.message || 'Failed to create note.')
      return false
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

  function handleFileUpload(event, conflictAction = null) {
    event?.preventDefault()
    if (selectedFiles.length === 0) return

    setUploading(true)
    setError('')
    const totalSize = selectedFiles.reduce((total, file) => total + file.size, 0)
    setUploadProgress({ loaded: 0, total: totalSize, percentage: 0, speed: 0 })

    const formData = new FormData()
    formData.append('folder', currentFolder)
    if (conflictAction) formData.append('conflictAction', conflictAction)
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
        setUploadConflicts(null)
        setSelectedFiles([])
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        await loadFiles(currentFolder)
      } else {
        if (xhr.status === 409 && Array.isArray(data.conflicts)) {
          setUploadConflicts(data.conflicts)
          return
        }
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
      const memberResponse = await fetch(`/api/family-members/${accountMember.id}`, {
        method: 'PUT',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: accountMember.first_name,
          last_name: accountMember.last_name,
          relationship: accountMember.relationship,
          birth_date: accountMember.birth_date,
          contact_number: accountMember.contact_number,
        }),
      })
      const memberData = await memberResponse.json()
      if (memberResponse.status === 401) { handleLogout(); return }
      if (!memberResponse.ok) throw new Error(memberData.message || 'Failed to update family member.')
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

            <Button type="submit" disabled={loginLoading} className="login-submit-btn">
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </Button>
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
            <Button
              type="button"
              className="secondary-button"
              onClick={loadUsers}
              disabled={usersLoading}
            >
              Refresh Users
            </Button>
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

            <Button type="submit" disabled={creatingUser} className="primary-button">
              {creatingUser ? 'Creating...' : '+ Create New User'}
            </Button>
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
                            <Button
                              type="button"
                              className="delete-button"
                              onClick={() => handleDeleteUser(u.id)}
                            >
                              Delete
                            </Button>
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
      />
      <Directories
        visible={activeTab === 'all' || activeTab === 'storage'} files={files} folders={folders}
        currentFolder={currentFolder} setCurrentFolder={setCurrentFolder} filesLoading={filesLoading}
        setFilesLoading={setFilesLoading} loadFiles={loadFiles} token={token} error={error}
        selectedFiles={selectedFiles} setSelectedFiles={setSelectedFiles} uploading={uploading}
        uploadProgress={uploadProgress} fileInputRef={fileInputRef} onUpload={handleFileUpload}
        uploadConflicts={uploadConflicts} onResolveUploadConflict={(action) => handleFileUpload(null, action)}
        onCancelUploadConflict={() => setUploadConflicts(null)}
        onCreateFolder={handleCreateFolder} onCreateNote={handleCreateNote} onOpenTextFile={openTextFile}
        onUpdateNote={handleUpdateNote} onRenameFolder={handleRenameFolder} onRenameSubmit={submitRenameFolder}
        onDeleteFolder={handleFolderDelete} onDeleteFile={handleFileDelete} formatFileSize={formatFileSize}
        formatFileType={formatFileType} isVideoFile={isVideoFile}
      />
      {/* Storage UI is encapsulated in Directories. */}
    </AppLayout>
  )
}

export default App

