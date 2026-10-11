
import { useEffect, useState, useRef } from 'react'
import './App.css'

const emptyForm = {
  first_name: '',
  last_name: '',
  relationship: '',
  birth_date: '',
  contact_number: '',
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

function formatSpeed(bytesPerSecond) {
  if (!bytesPerSecond || bytesPerSecond <= 0) return '0 KB/s'
  const kb = bytesPerSecond / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB/s`
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB/s`
}

function App() {
  const [members, setMembers] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [files, setFiles] = useState([])
  const [filesLoading, setFilesLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(null)
  const fileInputRef = useRef(null)

  async function loadFiles() {
    try {
      const response = await fetch('/api/files')
      if (!response.ok) {
        throw new Error('Failed to load files.')
      }
      setFiles(await response.json())
    } catch (err) {
      console.error(err)
    } finally {
      setFilesLoading(false)
    }
  }

  function handleFileUpload(event) {
    event.preventDefault()
    if (!selectedFile) return

    setUploading(true)
    setError('')
    setUploadProgress({ loaded: 0, total: selectedFile.size, percentage: 0, speed: 0 })

    const formData = new FormData()
    formData.append('file', selectedFile)

    const xhr = new XMLHttpRequest()
    let lastLoaded = 0
    let lastTime = performance.now()
    let currentSpeed = 0

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        const now = performance.now()
        const timeDiff = (now - lastTime) / 1000 // seconds

        // Update speed calculation periodically or when enough time has elapsed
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

      if (xhr.status >= 200 && xhr.status < 300) {
        setSelectedFile(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        await loadFiles()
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
    xhr.send(formData)
  }

  async function handleFileDelete(filename) {
    if (!window.confirm(`Delete "${filename}"?`)) return

    try {
      setError('')
      const response = await fetch(`/api/files/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete file.')
      }

      setFiles((previous) => previous.filter((file) => file.name !== filename))
    } catch (err) {
      setError(err.message || 'Failed to delete file.')
    }
  }

  async function loadMembers() {
    try {
      setError('')

      const response = await fetch('/api/family-members')

      if (!response.ok) {
        throw new Error('Failed to load family members.')
      }

      setMembers(await response.json())
    } catch (err) {
      setError(err.message || 'Cannot connect to HomeNest API.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMembers()
    loadFiles()
  }, [])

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

    try {
      const response = await fetch('/api/family-members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...form,
          relationship: form.relationship || null,
          birth_date: form.birth_date || null,
          contact_number: form.contact_number || null,
        }),
      })

      const data = response.status === 204
        ? null
        : await response.json()

      if (!response.ok) {
        throw new Error(data?.message || 'Failed to add family member.')
      }

      setForm(emptyForm)
      await loadMembers()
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
      })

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

  return (
    <main className="app">
      <header className="page-header">
        <div>
          <p className="eyebrow">YOUR FAMILY, ORGANIZED</p>
          <h1>HomeNest</h1>
          <p className="subtitle">
            Manage your family members in one place.
          </p>
        </div>

        <div className="member-count">
          <strong>{members.length}</strong>
          <span>Family members</span>
        </div>
      </header>

      {error && <div className="error-message">{error}</div>}

      <section className="panel">
        <h2>Add a family member</h2>

        <form onSubmit={handleSubmit}>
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

          <button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Add family member'}
          </button>
        </form>
      </section>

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
                  <th>Birth date</th>
                  <th>Contact</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {members.map((member) => (
                  <tr key={member.id}>
                    <td>
                      {member.first_name} {member.last_name}
                    </td>
                    <td>{member.relationship || '—'}</td>
                    <td>{member.birth_date || '—'}</td>
                    <td>{member.contact_number || '—'}</td>
                    <td>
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

      <section className="panel">
        <div className="section-heading">
          <h2>Storage ({files.length} {files.length === 1 ? 'file' : 'files'})</h2>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setFilesLoading(true)
              loadFiles()
            }}
          >
            Refresh
          </button>
        </div>

        <form onSubmit={handleFileUpload} className="upload-form">
          <div className="file-upload-row">
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => setSelectedFile(e.target.files[0] || null)}
            />
            <button type="submit" disabled={!selectedFile || uploading}>
              {uploading ? 'Uploading...' : 'Upload File'}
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
          <p className="empty-state">Loading files...</p>
        ) : files.length === 0 ? (
          <p className="empty-state">
            No files in storage yet. Upload a file above.
          </p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {files.map((file) => (
                  <tr key={file.name}>
                    <td>
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        className="file-link"
                      >
                        {file.name}
                      </a>
                    </td>
                    <td>{formatFileSize(file.size)}</td>
                    <td>
                      {file.updated_at
                        ? new Date(file.updated_at).toLocaleDateString()
                        : '—'}
                    </td>
                    <td>
                      <div className="table-actions">
                        <a
                          href={`${file.url}?download=true`}
                          className="secondary-button download-btn"
                          download
                        >
                          Download
                        </a>
                        <button
                          type="button"
                          className="delete-button"
                          onClick={() => handleFileDelete(file.name)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer>HomeNest · Your family, organized.</footer>
    </main>
  )
}

export default App
