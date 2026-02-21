/**
 * Analytics Page - Admin only
 */
import React, { useState, useEffect } from 'react';
import { analyticsAPI, studentAPI, examAPI } from '../utils/api';
import { FiBarChart2, FiTrendingUp, FiUsers } from 'react-icons/fi';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title,
  Tooltip, Legend, ArcElement, PointElement, LineElement, RadialLinearScale,
} from 'chart.js';
import { Bar, Doughnut, Line, Radar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement, RadialLinearScale);

const chartOpts = (title) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { labels: { color: '#94a3b8', font: { family: 'Inter', size: 11 } } },
    title: { display: !!title, text: title, color: '#cbd5e1' },
  },
  scales: {
    x: { ticks: { color: '#64748b' }, grid: { color: '#1e293b' } },
    y: { ticks: { color: '#64748b' }, grid: { color: '#1e293b' } },
  },
});

export default function AnalyticsPage() {
  const [dashboard, setDashboard] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [exams, setExams] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedExam, setSelectedExam] = useState('');
  const [deptData, setDeptData] = useState(null);
  const [examData, setExamData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsAPI.getDashboard(),
      studentAPI.getDepartments(),
      examAPI.getAll({ limit: 50, status: 'completed' }),
    ]).then(([dash, depts, examsRes]) => {
      setDashboard(dash.data.data);
      setDepartments(depts.data.data);
      setExams(examsRes.data.data);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selectedDept) {
      analyticsAPI.getDepartmentAnalytics(selectedDept).then(r => setDeptData(r.data.data));
    }
  }, [selectedDept]);

  useEffect(() => {
    if (selectedExam) {
      analyticsAPI.getExamAnalytics(selectedExam).then(r => setExamData(r.data.data));
    }
  }, [selectedExam]);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="spinner w-10 h-10" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><FiBarChart2 className="text-primary-400" /> Analytics</h1>
        <p className="page-subtitle">Institutional performance insights</p>
      </div>

      {/* Overview Stats */}
      {dashboard && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Students', value: dashboard.overview.totalStudents, color: 'text-primary-400' },
              { label: 'Faculty', value: dashboard.overview.totalFaculty, color: 'text-cyan-400' },
              { label: 'Exams', value: dashboard.overview.totalExams, color: 'text-amber-400' },
              { label: 'Pass Rate', value: `${dashboard.overview.passPercentage}%`, color: 'text-emerald-400' },
            ].map(({ label, value, color }) => (
              <div key={label} className="card p-5">
                <p className="text-xs text-dark-400">{label}</p>
                <p className={`text-3xl font-bold font-display ${color} mt-1`}>{value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Grade Distribution */}
            <div className="card p-6">
              <h3 className="text-sm font-semibold text-dark-200 mb-4">Overall Grade Distribution</h3>
              <div className="h-52">
                <Doughnut
                  data={{
                    labels: Object.keys(dashboard.gradeDistribution || {}),
                    datasets: [{
                      data: Object.values(dashboard.gradeDistribution || {}),
                      backgroundColor: [
                        'rgba(16,185,129,0.8)', 'rgba(5,150,105,0.8)', 'rgba(132,204,22,0.8)',
                        'rgba(234,179,8,0.8)', 'rgba(245,158,11,0.8)', 'rgba(249,115,22,0.8)', 'rgba(239,68,68,0.8)',
                      ],
                      borderWidth: 0,
                    }],
                  }}
                  options={{ responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'right', labels: { color: '#94a3b8', font: { size: 11 } } } } }}
                />
              </div>
            </div>

            {/* Dept performance bar */}
            <div className="card p-6">
              <h3 className="text-sm font-semibold text-dark-200 mb-4">Department Pass Rates</h3>
              <div className="h-52">
                <Bar
                  data={{
                    labels: (dashboard.deptPerformance || []).map(d => d.code),
                    datasets: [{
                      label: 'Avg Percentage',
                      data: (dashboard.deptPerformance || []).map(d => parseFloat(d.avg_percentage) || 0),
                      backgroundColor: 'rgba(99,102,241,0.7)',
                      borderColor: '#6366f1',
                      borderWidth: 2, borderRadius: 6,
                    }],
                  }}
                  options={{ ...chartOpts(), plugins: { legend: { display: false } } }}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Department Analytics */}
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-dark-200 mb-4 flex items-center gap-2">
          <FiUsers className="text-secondary-500" /> Department Deep Dive
        </h3>
        <div className="mb-4">
          <select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} className="input max-w-xs">
            <option value="">Select Department</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        {deptData && (
          <div>
            <h4 className="text-dark-300 font-medium mb-3">{deptData.department?.name}</h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="h-48">
                <Bar
                  data={{
                    labels: (deptData.semesterPerformance || []).map(s => `Sem ${s.semester}`),
                    datasets: [
                      { label: 'Avg %', data: (deptData.semesterPerformance || []).map(s => parseFloat(s.avg_percentage) || 0), backgroundColor: 'rgba(99,102,241,0.7)', borderRadius: 4 },
                      { label: 'Pass Rate', data: (deptData.semesterPerformance || []).map(s => parseFloat(s.pass_rate) || 0), backgroundColor: 'rgba(16,185,129,0.7)', borderRadius: 4 },
                    ],
                  }}
                  options={chartOpts('Semester Performance')}
                />
              </div>
              <div>
                <p className="text-xs text-dark-400 mb-2">Top Performers</p>
                <div className="space-y-1">
                  {(deptData.topStudents || []).slice(0, 5).map((s, i) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-dark-900">
                      <span className="text-sm text-dark-300">{s.first_name} {s.last_name}</span>
                      <span className="text-sm font-bold text-emerald-400">{parseFloat(s.avg_percentage || 0).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Exam Analytics */}
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-dark-200 mb-4 flex items-center gap-2">
          <FiTrendingUp className="text-amber-400" /> Exam Deep Dive
        </h3>
        <div className="mb-4">
          <select value={selectedExam} onChange={(e) => setSelectedExam(e.target.value)} className="input max-w-xs">
            <option value="">Select Completed Exam</option>
            {exams.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </div>
        {examData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-52">
              <Bar
                data={{
                  labels: ['Total', 'Passed', 'Failed', 'Absent'],
                  datasets: [{
                    data: [examData.overview?.total_students, examData.overview?.passed, examData.overview?.failed, examData.overview?.absent || 0],
                    backgroundColor: ['rgba(99,102,241,0.7)', 'rgba(16,185,129,0.7)', 'rgba(239,68,68,0.7)', 'rgba(245,158,11,0.7)'],
                    borderRadius: 6,
                  }],
                }}
                options={{ ...chartOpts(), plugins: { legend: { display: false } } }}
              />
            </div>
            <div className="h-52">
              <Bar
                data={{
                  labels: (examData.subjectPerformance || []).map(s => s.subject_code),
                  datasets: [{
                    label: 'Avg Score', data: (examData.subjectPerformance || []).map(s => parseFloat(s.avg_marks) || 0),
                    backgroundColor: 'rgba(6,182,212,0.7)', borderRadius: 6,
                  }],
                }}
                options={chartOpts('Subject-wise Average')}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
