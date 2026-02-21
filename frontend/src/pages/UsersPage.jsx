/**
 * Users Management Page (Admin Only)
 */
import React, { useState, useEffect, useCallback } from 'react';
import { userAPI } from '../utils/api';
import Modal from '../components/ui/Modal';
import toast from 'react-hot-toast';
import {
  FiPlus, FiSearch, FiEdit2, FiTrash2, FiToggleRight, FiToggleLeft,
  FiKey, FiFilter, FiRefreshCw, FiUsers, FiShield,
} from 'react-icons/fi';

const ROLE_BADGE = {
  admin: 'badge-primary',
  faculty: 'badge-info',
  student: 'badge-success',
};

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [isResetPwdModal, setIsResetPwdModal] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '', role: 'student', phone: '' });
  const [formErrors, setFormErrors] = useState({});
  const [newPassword, setNewPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userAPI.getAll({
        page: pagination.page, limit: pagination.limit,
        search: search || undefined, role: roleFilter || undefined,
      });
      setUsers(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, search, roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleCreateOrUpdate = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedUser) {
        await userAPI.update(selectedUser.id, {
          firstName: form.firstName, lastName: form.lastName,
          phone: form.phone, role: form.role,
        });
        toast.success('User updated successfully');
      } else {
        await userAPI.create(form);
        toast.success('User created successfully');
      }
      setIsModalOpen(false);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await userAPI.toggleStatus(user.id);
      toast.success(`User ${user.is_active ? 'deactivated' : 'activated'}`);
      fetchUsers();
    } catch { toast.error('Failed to toggle status'); }
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    setIsSubmitting(true);
    try {
      await userAPI.resetPassword(selectedUser.id, { newPassword });
      toast.success('Password reset successfully');
      setIsResetPwdModal(false);
      setNewPassword('');
    } catch { toast.error('Failed to reset password'); }
    finally { setIsSubmitting(false); }
  };

  const openCreate = () => {
    setSelectedUser(null);
    setForm({ email: '', password: 'Welcome@123', firstName: '', lastName: '', role: 'student', phone: '' });
    setIsModalOpen(true);
  };

  const openEdit = (user) => {
    setSelectedUser(user);
    setForm({ email: user.email, firstName: user.first_name, lastName: user.last_name, role: user.role, phone: user.phone || '', password: '' });
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <FiUsers className="text-primary-400" /> User Management
          </h1>
          <p className="page-subtitle">Manage all system users, roles and access</p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <FiPlus className="w-4 h-4" /> Add User
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-400 w-4 h-4" />
            <input
              type="text" placeholder="Search by name or email..."
              value={search} onChange={(e) => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
              className="input pl-10"
            />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input w-full sm:w-40">
            <option value="">All Roles</option>
            <option value="admin">Admin</option>
            <option value="faculty">Faculty</option>
            <option value="student">Student</option>
          </select>
          <button onClick={fetchUsers} className="btn-secondary">
            <FiRefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-dark-700 flex items-center justify-between">
          <span className="text-sm text-dark-400">{pagination.total} users found</span>
        </div>
        <div className="table-container">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="spinner w-8 h-8" />
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-700 to-secondary-600 flex items-center justify-center text-xs font-bold text-white">
                          {user.first_name?.[0]}{user.last_name?.[0]}
                        </div>
                        <div>
                          <p className="font-medium text-dark-100">{user.first_name} {user.last_name}</p>
                          <p className="text-xs text-dark-500">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge ${ROLE_BADGE[user.role]}`}>{user.role}</span></td>
                    <td>
                      <span className={`badge ${user.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-dark-400 text-xs">
                      {user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="text-dark-400 text-xs">{new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button onClick={() => openEdit(user)} className="btn-icon btn-secondary btn-sm" title="Edit">
                          <FiEdit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleToggleStatus(user)} 
                          className={`btn-icon btn-sm ${user.is_active ? 'btn-danger' : 'btn-success'}`} 
                          title={user.is_active ? 'Deactivate' : 'Activate'}>
                          {user.is_active ? <FiToggleRight className="w-3.5 h-3.5" /> : <FiToggleLeft className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => { setSelectedUser(user); setIsResetPwdModal(true); }}
                          className="btn-icon btn-secondary btn-sm" title="Reset Password">
                          <FiKey className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && users.length === 0 && (
                  <tr><td colSpan={6} className="text-center py-12 text-dark-500">No users found</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {pagination.total > pagination.limit && (
          <div className="p-4 border-t border-dark-700 flex items-center justify-between">
            <span className="text-sm text-dark-400">
              Page {pagination.page} of {Math.ceil(pagination.total / pagination.limit)}
            </span>
            <div className="flex gap-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                className="btn-secondary btn-sm disabled:opacity-40"
              >Prev</button>
              <button
                disabled={pagination.page >= Math.ceil(pagination.total / pagination.limit)}
                onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                className="btn-secondary btn-sm disabled:opacity-40"
              >Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}
        title={selectedUser ? 'Edit User' : 'Create New User'}
        footer={
          <>
            <button onClick={() => setIsModalOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleCreateOrUpdate} disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <div className="spinner w-4 h-4" /> : selectedUser ? 'Update User' : 'Create User'}
            </button>
          </>
        }>
        <form className="space-y-4" onSubmit={handleCreateOrUpdate}>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">First Name *</label>
              <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                placeholder="John" className="input" required />
            </div>
            <div className="form-group">
              <label className="label">Last Name *</label>
              <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                placeholder="Doe" className="input" required />
            </div>
          </div>
          {!selectedUser && (
            <div className="form-group">
              <label className="label">Email *</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="user@example.com" className="input" required />
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Role *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input">
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="form-group">
              <label className="label">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 9876543210" className="input" />
            </div>
          </div>
          {!selectedUser && (
            <div className="form-group">
              <label className="label">Initial Password *</label>
              <input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Welcome@123" className="input" required />
            </div>
          )}
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal isOpen={isResetPwdModal} onClose={() => setIsResetPwdModal(false)}
        title={`Reset Password - ${selectedUser?.first_name} ${selectedUser?.last_name}`}
        footer={
          <>
            <button onClick={() => setIsResetPwdModal(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleResetPassword} disabled={isSubmitting} className="btn-danger">
              {isSubmitting ? <div className="spinner w-4 h-4" /> : 'Reset Password'}
            </button>
          </>
        }>
        <div className="space-y-4">
          <p className="text-sm text-dark-400">Enter a new password for this user.</p>
          <div className="form-group">
            <label className="label">New Password</label>
            <input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
              placeholder="MinLength 8 chars" className="input" />
          </div>
        </div>
      </Modal>
    </div>
  );
}
