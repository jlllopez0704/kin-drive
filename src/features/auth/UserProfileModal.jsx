import { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Eye, EyeOff, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { getProfileRequest, updateProfileRequest, changePasswordRequest } from './api';

function Field({ label, value, disabled, onChange, type = "text", placeholder }) {
  return (
    <label>
      {label}
      <Input
        type={type}
        value={value || ""}
        disabled={disabled}
        onChange={onChange}
        placeholder={placeholder}
      />
    </label>
  );
}

export function UserProfileModal({ open, onClose, currentUser, onUserUpdate }) {
  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    relationship: '',
    birth_date: '',
    contact_number: '',
    name: '',
  });
  const [editable, setEditable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Password change state
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    let ignore = false;
    getProfileRequest()
      .then((data) => {
        if (!ignore) {
          setProfile(data);
          setFormData({
            first_name: data.first_name || '',
            last_name: data.last_name || '',
            relationship: data.relationship || '',
            birth_date: data.birth_date || '',
            contact_number: data.contact_number || '',
            name: data.name || '',
          });
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.message || 'Failed to load profile.');
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
    if (!editable) return;
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const response = await updateProfileRequest(formData);
      setProfile(response.user);
      setFormData({
        first_name: response.user.first_name || '',
        last_name: response.user.last_name || '',
        relationship: response.user.relationship || '',
        birth_date: response.user.birth_date || '',
        contact_number: response.user.contact_number || '',
        name: response.user.name || '',
      });
      setSuccess('Profile updated successfully.');
      setEditable(false);
      const fullName = [response.user.first_name, response.user.last_name].filter(Boolean).join(' ').trim() || response.user.name;
      onUserUpdate?.({
        ...currentUser,
        first_name: response.user.first_name || '',
        last_name: response.user.last_name || '',
        name: fullName,
      });
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e?.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (!passwordForm.newPassword || passwordForm.newPassword.length < 4) {
      setPasswordError('New password must be at least 4 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await changePasswordRequest(passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordSuccess('Password changed successfully.');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordSection(false);
    } catch (err) {
      setPasswordError(err.message || 'Failed to change password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleCancelEdit = () => {
    if (profile) {
      setFormData({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        relationship: profile.relationship || '',
        birth_date: profile.birth_date || '',
        contact_number: profile.contact_number || '',
        name: profile.name || '',
      });
    }
    setEditable(false);
    setError('');
  };

  const isHead = (profile?.role || currentUser?.role) === 'administrator';

  return (
    <Modal open={open} onClose={onClose} width={800} labelledBy="user-profile-modal-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">MY PROFILE</p>
          <h2 id="user-profile-modal-title" style={{ margin: '4px 0 0', fontSize: '22px' }}>
            {[profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || profile?.name || currentUser?.name || currentUser?.username}
          </h2>
        </div>
        <Button
          type="button"
          className="modal-close-button"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </Button>
      </div>

      <div className="edit-switch" style={{ marginTop: '12px' }}>
        <Switch
          id="user-profile-edit-switch"
          checked={editable}
          onCheckedChange={(val) => {
            setEditable(val);
            if (!val) handleCancelEdit();
          }}
        />
        <Label htmlFor="user-profile-edit-switch" style={{ cursor: 'pointer' }}>
          {editable ? "Editing enabled" : "Read only"}
        </Label>
      </div>

      {error && (
        <div className="error-message" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="success-message" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div style={{ padding: '36px 0', textAlign: 'center', color: '#64748b' }}>
          Loading profile information…
        </div>
      ) : (
        <form onSubmit={handleSaveProfile}>
          <div className="account-modal-columns">
            {/* Member Information Column */}
            <div className="account-modal-column">
              <div className="form-section-label">👤 Member Information</div>
              <div className="form-grid account-form-grid">
                <Field
                  label="First name"
                  value={formData.first_name}
                  disabled={!editable}
                  onChange={(e) => handleFieldChange("first_name", e.target.value)}
                  placeholder="First name"
                />
                <Field
                  label="Last name"
                  value={formData.last_name}
                  disabled={!editable}
                  onChange={(e) => handleFieldChange("last_name", e.target.value)}
                  placeholder="Last name"
                />
                <Field
                  label="Relationship"
                  value={formData.relationship}
                  disabled={!editable}
                  onChange={(e) => handleFieldChange("relationship", e.target.value)}
                  placeholder="e.g. Father, Daughter"
                />
                <Field
                  label="Birth date"
                  type="date"
                  value={formData.birth_date}
                  disabled={!editable}
                  onChange={(e) => handleFieldChange("birth_date", e.target.value)}
                />
                <Field
                  label="Contact number"
                  value={formData.contact_number}
                  disabled={!editable}
                  onChange={(e) => handleFieldChange("contact_number", e.target.value)}
                  placeholder="Contact number"
                />
              </div>
            </div>

            {/* Account Information Column */}
            <div className="account-modal-column">
              <div className="form-section-label form-section-label--account">
                🔐 Account Information
              </div>
              <div className="form-grid account-form-grid">
                <label>
                  Username
                  <Input
                    value={profile?.username || currentUser?.username || ""}
                    disabled
                    style={{ background: '#f8fafc', color: '#64748b' }}
                  />
                </label>
                <label>
                  Display name
                  <Input
                    value={formData.name}
                    disabled={!editable}
                    onChange={(e) => handleFieldChange("name", e.target.value)}
                    placeholder="Display name"
                  />
                </label>
                <label>
                  Role
                  <div style={{
                    height: '42px',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0 12px',
                    background: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#334155'
                  }}>
                    {isHead ? '👑 Family Head (Administrator)' : '👤 Family Member'}
                  </div>
                </label>
              </div>

              {/* Password Section Toggle */}
              <div style={{ marginTop: '20px' }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowPasswordSection((prev) => !prev);
                    setPasswordError('');
                    setPasswordSuccess('');
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    background: showPasswordSection ? '#eff6ff' : '#f8fafc',
                    color: showPasswordSection ? '#2563eb' : '#334155',
                    borderColor: showPasswordSection ? '#bfdbfe' : '#cbd5e1',
                  }}
                >
                  <KeyRound size={16} />
                  <span>{showPasswordSection ? 'Hide Change Password' : 'Change Password'}</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Change Password Collapsible Section */}
          {showPasswordSection && (
            <div style={{
              marginTop: '22px',
              padding: '18px 20px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
            }}>
              <div style={{
                fontSize: '14px',
                fontWeight: 700,
                color: '#0f172a',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <KeyRound size={16} className="text-blue-600" />
                <span>Change Your Password</span>
              </div>

              {passwordError && (
                <div className="error-message" style={{ marginBottom: '14px', padding: '10px 14px', fontSize: '13px' }}>
                  {passwordError}
                </div>
              )}
              {passwordSuccess && (
                <div className="success-message" style={{ marginBottom: '14px', padding: '10px 14px', fontSize: '13px' }}>
                  {passwordSuccess}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                <label>
                  Current password
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Input
                      type={showCurrentPassword ? 'text' : 'password'}
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                      placeholder="Current password"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        padding: '6px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                      aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                    >
                      {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <label>
                  New password
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Input
                      type={showNewPassword ? 'text' : 'password'}
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                      placeholder="At least 4 chars"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        padding: '6px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <label>
                  Confirm new password
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                      placeholder="Repeat new password"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        padding: '6px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' }}>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowPasswordSection(false);
                    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    setPasswordError('');
                  }}
                  className="secondary-button"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={passwordSaving || !passwordForm.currentPassword || !passwordForm.newPassword}
                  onClick={handleChangePassword}
                  className="primary-button"
                >
                  {passwordSaving ? 'Updating…' : 'Update Password'}
                </Button>
              </div>
            </div>
          )}

          {/* Profile Edit Actions */}
          {editable && (
            <div className="modal-actions">
              <Button
                type="button"
                className="secondary-button"
                onClick={handleCancelEdit}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}

export default UserProfileModal;
