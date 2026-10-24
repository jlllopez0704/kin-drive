import { useState } from 'react';

const emptyForm = {
  first_name: '', last_name: '', relationship: '', birth_date: '', contact_number: '',
  username: '', password: '', role: 'standard',
};

export function useFamiliesState() {
  const [members, setMembers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accountMember, setAccountMember] = useState(null);
  const [accountEditable, setAccountEditable] = useState(false);
  const [accountSaving, setAccountSaving] = useState(false);
  return {
    members, setMembers, form, setForm, loading, setLoading, saving, setSaving,
    accountMember, setAccountMember, accountEditable, setAccountEditable,
    accountSaving, setAccountSaving,
  };
}

export { emptyForm };
