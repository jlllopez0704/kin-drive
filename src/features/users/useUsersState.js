import { useState } from 'react';

export function useUsersState() {
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSuccessMessage, setUserSuccessMessage] = useState('');
  return { users, setUsers, usersLoading, setUsersLoading, userSuccessMessage, setUserSuccessMessage };
}
