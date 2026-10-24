import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function AddFamilyMember({ visible, form, onChange, onSubmit, saving }) {
  if (!visible) return null
  return <section className="panel add-member-panel">
    <div className="section-heading"><h2>Add a Family Member</h2></div>
    <form onSubmit={onSubmit}>
      <div className="form-section-label">👤 Member Information</div>
      <div className="form-grid">
        {['first_name', 'last_name', 'relationship', 'birth_date', 'contact_number'].map((name) => (
          <label key={name} className={name === 'contact_number' ? 'full-width' : ''}>{name.replace('_', ' ')}{name === 'first_name' || name === 'last_name' ? ' *' : ''}
            <Input type={name === 'birth_date' ? 'date' : name === 'contact_number' ? 'tel' : 'text'} name={name} value={form[name]} onChange={onChange} required={name === 'first_name' || name === 'last_name'} maxLength={name === 'contact_number' ? 30 : 100} />
          </label>
        ))}
      </div>
      <div className="form-section-label form-section-label--account">🔐 Account Setup</div>
      <div className="form-grid">
        <label>Username *<Input name="username" value={form.username} onChange={onChange} required maxLength={50} autoComplete="new-password" /></label>
        <label>Password *<Input type="password" name="password" value={form.password} onChange={onChange} required minLength={4} autoComplete="new-password" /></label>
        <label className="full-width">Role<select name="role" value={form.role} onChange={onChange}><option value="standard">Standard (Family Member)</option><option value="administrator">Administrator (Family Head)</option></select></label>
      </div>
      <Button type="submit" disabled={saving} className="submit-member-btn">{saving ? 'Adding...' : '+ Add Family Member'}</Button>
    </form>
  </section>
}

