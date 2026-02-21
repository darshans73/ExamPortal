/**
 * Dashboard Page - Role-based dashboard
 * Admin: Stats + Analytics overview
 * Faculty: My exams + pending marks
 * Student: My results + GPA
 */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { analyticsAPI } from '../utils/api';
import {
  FiUsers, FiBook, FiBarChart2, FiAward, FiTrendingUp, FiTrendingDown,
  FiActivity, FiCheckCircle, FiXCircle, FiAlertCircle, FiClock, FiArrowRight,
} from 'react-icons/fi';
import { HiOutlineAcademicCap } from 'react-icons/hi';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title,
  Tooltip, Legend, ArcElement, PointElement, LineElement,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement);

const chartDefaults = {
  plugins: {
    legend: { labels: { color: '#94a3b8', font: { family: 'Inter' } } },
  },
  scales: {
    x: { ticks: { color: '#64748b' }, grid: { color: '#1e293b' } },
    y: { ticks: { color: '#64748b' }, grid: { color: '#1e293b' } },
  },
};

function StatCard({ title, value, icon: Icon, color, change, subtitle }) {
  return (
    <div className="stat-card group hover:border-dark-600 transition-all duration-300">
      <div className={`absolute top-0 left-0 right-0 h-0.5 rounded-t-2xl ${color}`} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-dark-400 uppercase tracking-wider">{title}</p>
          <p className="text-3xl font-bold font-display text-dark-50 mt-2">{value}</p>
          {subtitle && <p className="text-xs text-dark-500 mt-1">{subtitle}</p>}
          {change !== undefined && (
            <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${change >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {change >= 0 ? <FiTrendingUp className="w-3 h-3" /> : <FiTrendingDown className="w-3 h-3" />}
              <span>{Math.abs(change)}% from last period</span>
            </div>
          )}
        </div>
        <div className={`p-3 rounded-xl bg-gradient-to-br opacity-80 group-hover:opacity-100 transition-opacity ${color} bg-opacity-10`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, isAdmin, isFaculty, isStudent } = useAuth();
  const navigate = useNavigate();
  const [dashData, setDashData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isAdmin()) {
      loadAdminDashboard();
    } else {
      setIsLoading(false);
    }
  }, []);

  const loadAdminDashboard = async () => {
    try {
      const res = await analyticsAPI.getDashboard();
      setDashData(res.data.data);
    } catch (error) {
      console.error('Dashboard error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner w-10 h-10" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">
            Welcome, <span className="text-gradient">{user?.first_name}</span>! 👋
          </h1>
          <p className="page-subtitle capitalize">{user?.role} Dashboard • {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-dark-800 border border-dark-700">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs text-dark-400 font-medium">System Online</span>
        </div>
      </div>

      {/* ---- ADMIN DASHBOARD ---- */}
      {isAdmin() && dashData && (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Students" value={dashData.overview.totalStudents} icon={HiOutlineAcademicCap} color="bg-primary-600" subtitle="Active students" />
            <StatCard title="Faculty Members" value={dashData.overview.totalFaculty} icon={FiUsers} color="bg-secondary-500" subtitle="Teaching staff" />
            <StatCard title="Examinations" value={dashData.overview.totalExams} icon={FiBook} color="bg-amber-500" subtitle="All time" />
            <StatCard title="Pass Rate" value={`${dashData.overview.passPercentage}%`} icon={FiAward} color="bg-emerald-500" subtitle="Published results" />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Pass/Fail Doughnut */}
            <div className="card p-6">
              <h3 className="text-sm font-semibold text-dark-200 mb-4">Pass / Fail Distribution</h3>
              <div className="h-48">
                <Doughnut
                  data={{
                    labels: ['Passed', 'Failed'],
                    datasets: [{
                      data: [dashData.passFailStats.pass, dashData.passFailStats.fail],
                      backgroundColor: ['rgba(16,185,129,0.8)', 'rgba(239,68,68,0.8)'],
                      borderColor: ['#10b981', '#ef4444'],
                      borderWidth: 2,
                    }],
                  }}
                  options={{
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16, font: { size: 12 } } } },
                    cutout: '70%',
                  }}
                />
              </div>
            </div>

            {/* Department Performance */}
            <div className="card p-6 lg:col-span-2">
              <h3 className="text-sm font-semibold text-dark-200 mb-4">Department Performance</h3>
              <div className="h-48">
                <Bar
                  data={{
                    labels: dashData.deptPerformance.map(d => d.code),
                    datasets: [{
                      label: 'Avg %',
                      data: dashData.deptPerformance.map(d => d.avg_percentage || 0),
                      backgroundColor: 'rgba(99,102,241,0.7)',
                      borderColor: '#6366f1',
                      borderWidth: 2,
                      borderRadius: 6,
                    }],
                  }}
                  options={{
                    responsive: true, maintainAspectRatio: false,
                    ...chartDefaults,
                    plugins: { legend: { display: false } },
                  }}
                />
              </div>
            </div>
          </div>

          {/* Recent Exams + Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Recent Exams */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-dark-200">Recent Examinations</h3>
                <button onClick={() => navigate('/exams')} className="text-xs text-primary-400 hover:text-primary-300 flex items-center gap-1">
                  View all <FiArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-3">
                {dashData.recentExams.slice(0, 4).map((exam) => (
                  <div key={exam.id} className="flex items-center justify-between p-3 rounded-xl bg-dark-900 hover:bg-dark-800 transition-colors cursor-pointer"
                    onClick={() => navigate(`/results/${exam.id}`)}>
                    <div>
                      <p className="text-sm font-medium text-dark-200">{exam.title}</p>
                      <p className="text-xs text-dark-500">{exam.department_name} • {exam.result_count} results</p>
                    </div>
                    <span className={`badge ${
                      exam.status === 'completed' ? 'badge-success' :
                      exam.status === 'ongoing' ? 'badge-warning' :
                      exam.status === 'draft' ? 'badge-secondary' : 'badge-info'
                    }`}>{exam.status}</span>
                  </div>
                ))}
                {dashData.recentExams.length === 0 && (
                  <p className="text-dark-500 text-sm text-center py-4">No exams yet</p>
                )}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-dark-200 flex items-center gap-2">
                  <FiActivity className="w-4 h-4 text-primary-400" />
                  Recent Activity
                </h3>
                <button onClick={() => navigate('/audit-logs')} className="text-xs text-primary-400 hover:text-primary-300 flex items-center gap-1">
                  View all <FiArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-2">
                {dashData.recentActivity.slice(0, 6).map((log, i) => (
                  <div key={i} className="flex items-start gap-3 text-xs">
                    <div className={`mt-0.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                      log.status === 'success' ? 'bg-emerald-500' : 'bg-red-500'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-dark-300 font-medium">{log.action.replace(/_/g, ' ')}</p>
                      <p className="text-dark-500 truncate">{log.user_name || log.user_email}</p>
                    </div>
                    <span className="text-dark-600 flex-shrink-0">
                      {new Date(log.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ---- FACULTY DASHBOARD ---- */}
      {isFaculty() && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-6 text-center cursor-pointer hover:border-primary-500/50 transition-colors" onClick={() => navigate('/exams')}>
              <FiBook className="w-8 h-8 text-primary-400 mx-auto mb-3" />
              <h3 className="font-display font-semibold text-dark-100">My Examinations</h3>
              <p className="text-dark-500 text-sm mt-1">View and manage exams</p>
            </div>
            <div className="card p-6 text-center cursor-pointer hover:border-amber-500/50 transition-colors" onClick={() => navigate('/students')}>
              <HiOutlineAcademicCap className="w-8 h-8 text-amber-400 mx-auto mb-3" />
              <h3 className="font-display font-semibold text-dark-100">Student Records</h3>
              <p className="text-dark-500 text-sm mt-1">Browse student information</p>
            </div>
            <div className="card p-6 text-center cursor-pointer hover:border-emerald-500/50 transition-colors" onClick={() => navigate('/exams')}>
              <FiBarChart2 className="w-8 h-8 text-emerald-400 mx-auto mb-3" />
              <h3 className="font-display font-semibold text-dark-100">Enter Marks</h3>
              <p className="text-dark-500 text-sm mt-1">Enter & finalize marks</p>
            </div>
          </div>

          <div className="card p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary-600/10 border border-primary-500/20 flex items-center justify-center mx-auto mb-4">
              <FiBook className="w-8 h-8 text-primary-400" />
            </div>
            <h3 className="font-display font-semibold text-dark-100 text-lg">Faculty Portal</h3>
            <p className="text-dark-400 text-sm mt-2 max-w-md mx-auto">
              Navigate to Examinations to view your assigned exams and enter marks for students.
            </p>
            <button onClick={() => navigate('/exams')} className="btn-primary mt-4">
              Go to Examinations
            </button>
          </div>
        </div>
      )}

      {/* ---- STUDENT DASHBOARD ---- */}
      {isStudent() && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="card p-8 text-center cursor-pointer hover:border-primary-500/50 transition-all group" onClick={() => navigate('/my-results')}>
              <div className="w-16 h-16 rounded-2xl bg-primary-600/10 border border-primary-500/20 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <FiAward className="w-8 h-8 text-primary-400" />
              </div>
              <h3 className="font-display font-semibold text-dark-100 text-lg">My Results</h3>
              <p className="text-dark-400 text-sm mt-2">View your examination results and marksheets</p>
              <div className="mt-4 btn-primary inline-flex">View Results <FiArrowRight className="w-4 h-4 ml-2" /></div>
            </div>
            <div className="card p-8 text-center cursor-pointer hover:border-secondary-500/50 transition-all group" onClick={() => navigate('/profile')}>
              <div className="w-16 h-16 rounded-2xl bg-secondary-500/10 border border-secondary-500/20 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <HiOutlineAcademicCap className="w-8 h-8 text-secondary-500" />
              </div>
              <h3 className="font-display font-semibold text-dark-100 text-lg">My Profile</h3>
              <p className="text-dark-400 text-sm mt-2">View your student profile and details</p>
              <div className="mt-4 btn-outline inline-flex">View Profile <FiArrowRight className="w-4 h-4 ml-2" /></div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-dark-700 flex items-center justify-center">
                <FiClock className="w-5 h-5 text-dark-400" />
              </div>
              <div>
                <h3 className="text-dark-100 font-semibold">Academic Information</h3>
                <p className="text-dark-500 text-xs">Your registered details</p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="p-3 rounded-xl bg-dark-900">
                <p className="text-xs text-dark-500 mb-1">Name</p>
                <p className="text-sm font-medium text-dark-200">{user?.first_name} {user?.last_name}</p>
              </div>
              <div className="p-3 rounded-xl bg-dark-900">
                <p className="text-xs text-dark-500 mb-1">Email</p>
                <p className="text-sm font-medium text-dark-200 truncate">{user?.email}</p>
              </div>
              <div className="p-3 rounded-xl bg-dark-900">
                <p className="text-xs text-dark-500 mb-1">Role</p>
                <p className="text-sm font-medium text-dark-200 capitalize">{user?.role}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
