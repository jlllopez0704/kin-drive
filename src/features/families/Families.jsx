import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";

function Field({ label, value, disabled, onChange }) {
  return (
    <label>
      {label}
      <Input value={value || ""} disabled={disabled} onChange={onChange} />
    </label>
  );
}

export default function Families({
  visible,
  members,
  loading,
  onRefresh,
  onOpenAccount,
  onDelete,
  accountMember,
  accountEditable,
  setAccountEditable,
  setAccountMember,
  accountSaving,
  onSaveAccount,
  onResetPassword,
}) {
  const originalAccount = useRef(null);
  const [memberToDelete, setMemberToDelete] = useState(null);
  useEffect(() => {
    if (accountMember) originalAccount.current = accountMember;
    // The original value is captured only when switching to a different account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountMember?.id]);
  if (!visible) return null;
  const update = (field, value) =>
    setAccountMember((previous) => ({ ...previous, [field]: value }));
  const cancel = () => {
    setAccountMember(originalAccount.current);
    setAccountEditable(false);
  };
  return (
    <>
      <section className="panel">
        <div className="section-heading">
          <h2>Family members</h2>
          <Button
            type="button"
            className="secondary-button"
            onClick={onRefresh}
          >
            Refresh
          </Button>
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
                      <strong>
                        {member.first_name} {member.last_name}
                      </strong>
                    </td>
                    <td>{member.relationship || "—"}</td>
                    <td>
                      {member.user_username ? (
                        <div className="member-account-info">
                          <span className="aligned-user-tag">
                            @{member.user_username}
                          </span>
                          <span className={`role-badge ${member.user_role}`}>
                            {member.user_role === "administrator"
                              ? "👑 Family Head"
                              : "👤 Member"}
                          </span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{member.birth_date || "—"}</td>
                    <td>{member.contact_number || "—"}</td>
                    <td>
                      <Button
                        type="button"
                        className="secondary-button mx-2"
                        onClick={() => onOpenAccount(member)}
                        disabled={!member.user_username}
                      >
                        View Account
                      </Button>
                      <Button
                        type="button"
                        className="delete-button"
                        onClick={() => setMemberToDelete(member)}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {memberToDelete && (
        <Modal
          open
          onClose={() => setMemberToDelete(null)}
          className="delete-confirmation-modal"
          labelledBy="delete-member-title"
        >
          <h2 id="delete-member-title">Delete family member?</h2>
          <p>
            Delete {memberToDelete.first_name} {memberToDelete.last_name} and
            their linked account?
          </p>
          <div className="modal-actions">
            <Button
              type="button"
              className="secondary-button"
              onClick={() => setMemberToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="delete-button"
              onClick={async () => {
                const deleted = await onDelete(memberToDelete.id);
                if (deleted) setMemberToDelete(null);
              }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      )}
      {accountMember && (
        <Modal open onClose={() => setAccountMember(null)} labelledBy="account-modal-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">FAMILY MEMBER ACCOUNT</p>
              </div>
              <Button
                type="button"
                className="modal-close-button"
                onClick={() => setAccountMember(null)}
                aria-label="Close"
              >
                ×
              </Button>
            </div>
            <div className="edit-switch">
              <Switch
                id="account-edit-switch"
                checked={accountEditable}
                onCheckedChange={setAccountEditable}
              />
              <Label htmlFor="account-edit-switch">
                {accountEditable ? "Editing enabled" : "Read only"}
              </Label>
            </div>
            <div className="account-modal-columns">
            <div className="account-modal-column">
            <div className="form-section-label">👤 Member Information</div>
            <div className="form-grid account-form-grid">
              <Field label="First name" value={accountMember.first_name} disabled={!accountEditable} onChange={(e) => update("first_name", e.target.value)} />
              <Field label="Last name" value={accountMember.last_name} disabled={!accountEditable} onChange={(e) => update("last_name", e.target.value)} />
              <Field label="Relationship" value={accountMember.relationship} disabled={!accountEditable} onChange={(e) => update("relationship", e.target.value)} />
              <Field label="Birth date" value={accountMember.birth_date} disabled={!accountEditable} onChange={(e) => update("birth_date", e.target.value)} />
              <Field
                label="Contact number"
                value={accountMember.contact_number}
                disabled={!accountEditable}
                onChange={(e) => update("contact_number", e.target.value)}
              />
            </div>
            </div>
            <div className="account-modal-column">
            <div className="form-section-label form-section-label--account">
              🔐 Account Information
            </div>
            <div className="form-grid account-form-grid">
              <label>
                Username
                <Input
                  value={accountMember.account_username || ""}
                  disabled={!accountEditable}
                  onChange={(e) => update("account_username", e.target.value)}
                />
              </label>
              <label>
                Display name
                <Input
                  value={accountMember.account_name || ""}
                  disabled={!accountEditable}
                  onChange={(e) => update("account_name", e.target.value)}
                />
              </label>
              <label>
                Role
                <select
                  value={accountMember.account_role || "standard"}
                  disabled={!accountEditable}
                  onChange={(e) => update("account_role", e.target.value)}
                >
                  <option value="standard">Standard</option>
                  <option value="administrator">Administrator</option>
                </select>
              </label>
            </div>
            </div>
            </div>
            {accountEditable && (
              <div className="modal-actions">
                <Button
                  type="button"
                  className="button-warning"
                  onClick={onResetPassword}
                  disabled={accountSaving}
                >
                  Reset password
                </Button>
                <Button
                  type="button"
                  className="secondary-button"
                  onClick={cancel}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="primary-button"
                  onClick={onSaveAccount}
                  disabled={accountSaving}
                >
                  {accountSaving ? "Saving..." : "Save changes"}
                </Button>
              </div>
            )}
        </Modal>
      )}
    </>
  );
}

