/**
 * Profile Page
 */
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../utils/api';
import toast from 'react-hot-toast';
import { FiUser, FiMail, FiPhone, FiLock, FiSave, FiShield } from 'react-icons/fi';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingPwd, setIsChangingPwd] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (pwdForm.newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setIsChangingPwd(true);
    try {
      await authAPI.changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      toast.success('Password changed successfully');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setIsChangingPwd(false);
    }
  };

  const roleColors = {
    admin: 'from-purple-500 to-primary-600',
    faculty: 'from-blue-500 to-cyan-600',
    student: 'from-emerald-500 to-teal-600',
  };

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="page-title flex items-center gap-2">
        <FiUser className="text-primary-400" /> My Profile
      </h1>

      {/* Profile Card */}
      <div className="card overflow-hidden">
        <div className={`h-24 bg-gradient-to-r ${roleColors[user?.role] || 'from-primary-600 to-secondary-600'}`} />
        <div className="px-6 pb-6">
          <div className="flex items-end gap-4 -mt-10 mb-4">
            <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${roleColors[user?.role]} border-4 border-dark-800 flex items-center justify-center text-2xl font-bold text-white`}>
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </div>
            <div className="pb-1">
              <h2 className="text-xl font-bold font-display text-dark-50">
                {user?.first_name} {user?.last_name}
              </h2>
              <span className="badge badge-primary capitalize">{user?.role}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-dark-900">
              <FiMail className="text-dark-400 w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs text-dark-500">Email</p>
                <p className="text-sm font-medium text-dark-200">{user?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-dark-900">
              <FiPhone className="text-dark-400 w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs text-dark-500">Phone</p>
                <p className="text-sm font-medium text-dark-200">{user?.phone || 'Not provided'}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-dark-900">
              <FiShield className="text-dark-400 w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs text-dark-500">Account Status</p>
                <p className="text-sm font-medium text-emerald-400">Active & Verified</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-dark-900">
              <FiUser className="text-dark-400 w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs text-dark-500">Last Login</p>
                <p className="text-sm font-medium text-dark-200">
                  {user?.last_login ? new Date(user.last_login).toLocaleString() : 'Now'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Change Password */}
      <div className="card p-6">
        <h3 className="text-base font-semibold text-dark-100 flex items-center gap-2 mb-5">
          <FiLock className="text-primary-400 w-4 h-4" /> Change Password
        </h3>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="form-group">
            <label className="label">Current Password</label>
            <input type="password" value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
              placeholder="Your current password" className="input" required />
          </div>
          <div className="form-group">
            <label className="label">New Password</label>
            <input type="password" value={pwdForm.newPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
              placeholder="Min 8 chars, include uppercase, number, special char" className="input" required />
          </div>
          <div className="form-group">
            <label className="label">Confirm New Password</label>
            <input type="password" value={pwdForm.confirmPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
              placeholder="Repeat new password" className="input" required />
          </div>
          <div className="p-3 rounded-xl bg-dark-900 border border-primary-500/20">
            <p className="text-xs text-dark-400">
              Password must: be ≥8 characters • contain uppercase & lowercase • include a number • include a special character
            </p>
          </div>
          <button type="submit" disabled={isChangingPwd} className="btn-primary">
            {isChangingPwd ? <div className="spinner w-4 h-4" /> : <FiSave className="w-4 h-4" />}
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
}
