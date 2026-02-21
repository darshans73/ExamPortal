/**
 * App Layout - Sidebar + Topbar + Main Content
 */
import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  FiHome, FiUsers, FiBook, FiFileText, FiBarChart2,
  FiLogOut, FiMenu, FiX, FiUser, FiShield, FiClipboard,
  FiEdit3, FiAward, FiActivity,
} from 'react-icons/fi';
import { HiOutlineAcademicCap } from 'react-icons/hi';

const navLinks = {
  admin: [
    { path: '/dashboard', label: 'Dashboard', icon: FiHome },
    { path: '/users', label: 'User Management', icon: FiUsers },
    { path: '/students', label: 'Students', icon: HiOutlineAcademicCap },
    { path: '/exams', label: 'Examinations', icon: FiBook },
    { path: '/analytics', label: 'Analytics', icon: FiBarChart2 },
    { path: '/audit-logs', label: 'Audit Logs', icon: FiActivity },
  ],
  faculty: [
    { path: '/dashboard', label: 'Dashboard', icon: FiHome },
    { path: '/students', label: 'Students', icon: HiOutlineAcademicCap },
    { path: '/exams', label: 'Examinations', icon: FiBook },
  ],
  student: [
    { path: '/dashboard', label: 'Dashboard', icon: FiHome },
    { path: '/my-results', label: 'My Results', icon: FiAward },
    { path: '/profile', label: 'My Profile', icon: FiUser },
  ],
};

const roleColors = {
  admin: 'bg-purple-500/20 text-purple-400',
  faculty: 'bg-blue-500/20 text-blue-400',
  student: 'bg-emerald-500/20 text-emerald-400',
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const links = navLinks[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <div className="flex h-screen overflow-hidden bg-dark-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed top-0 left-0 z-30 h-full w-64 bg-dark-900 border-r border-dark-800
        transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:relative
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        flex flex-col
      `}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b border-dark-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center shadow-glow-sm">
            <HiOutlineAcademicCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold font-display text-dark-50">ExamPortal</h1>
            <p className="text-xs text-dark-500">Secure Management</p>
          </div>
          <button
            className="ml-auto lg:hidden text-dark-400 hover:text-dark-200"
            onClick={() => setSidebarOpen(false)}
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto no-scrollbar">
          {links.map(({ path, label, icon: Icon }) => (
            <button
              key={path}
              onClick={() => { navigate(path); setSidebarOpen(false); }}
              className={`sidebar-link w-full ${isActive(path) ? 'active' : ''}`}
            >
              <Icon className="icon w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* User Profile */}
        <div className="p-3 border-t border-dark-800">
          <button
            onClick={() => { navigate('/profile'); setSidebarOpen(false); }}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-dark-800 transition-colors group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-secondary-600 flex items-center justify-center text-white text-sm font-bold">
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-medium text-dark-200 truncate">
                {user?.first_name} {user?.last_name}
              </p>
              <span className={`text-xs px-1.5 py-0.5 rounded-md ${roleColors[user?.role]}`}>
                {user?.role}
              </span>
            </div>
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 mt-1 rounded-xl text-dark-400 hover:bg-red-500/10 hover:text-red-400 transition-all text-sm font-medium"
          >
            <FiLogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="h-16 bg-dark-900/80 backdrop-blur-sm border-b border-dark-800 flex items-center px-4 lg:px-6 gap-4 flex-shrink-0">
          <button
            className="lg:hidden text-dark-400 hover:text-dark-200 p-2 rounded-lg hover:bg-dark-800 transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <FiMenu className="w-5 h-5" />
          </button>

          {/* Breadcrumb / Title */}
          <div className="flex-1">
            <h2 className="text-sm font-medium text-dark-300">
              {links.find(l => l.path === location.pathname)?.label || 'Page'}
            </h2>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-dark-800 border border-dark-700">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-dark-400">Secure Session</span>
            </div>
            <button
              onClick={() => navigate('/profile')}
              className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-secondary-600 flex items-center justify-center text-white text-sm font-bold hover:opacity-90 transition-opacity"
            >
              {user?.first_name?.[0]}{user?.last_name?.[0]}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-7xl mx-auto animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
