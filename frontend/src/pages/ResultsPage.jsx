/**
 * Results Page - Admin/Faculty view of exam results
 */
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { marksAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  FiArrowLeft, FiDownload, FiBarChart2, FiCheck, FiSend,
  FiSearch, FiAward, FiUsers, FiPercent,
} from 'react-icons/fi';

const GRADE_COLORS = {
  'O': 'text-emerald-400', 'A+': 'text-green-400', 'A': 'text-lime-400',
  'B+': 'text-yellow-400', 'B': 'text-amber-400', 'C': 'text-orange-400', 'F': 'text-red-400',
};

export default function ResultsPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [results, setResults] = useState([]);
  const [examInfo, setExamInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [search, setSearch] = useState('');
  const [isPublished, setIsPublished] = useState(false);

  useEffect(() => { loadResults(); }, [examId]);

  const loadResults = async () => {
    setLoading(true);
    try {
      const res = await marksAPI.getExamResults(examId);
      setResults(res.data.data.results || []);
      setExamInfo(res.data.data.exam);
      setIsPublished(res.data.data.exam?.results_published || false);
    } catch { toast.error('Failed to load results'); }
    finally { setLoading(false); }
  };

  const handleCalculate = async () => {
    if (!confirm('Calculate results for all students in this exam?')) return;
    setCalculating(true);
    try {
      await marksAPI.calculateResults(examId);
      toast.success('Results calculated successfully!');
      loadResults();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Calculation failed');
    } finally { setCalculating(false); }
  };

  const handlePublish = async () => {
    if (!confirm('PUBLISH these results? Students will be able to view their marksheets.')) return;
    setPublishing(true);
    try {
      await marksAPI.publishResults(examId);
      toast.success('Results published successfully!');
      setIsPublished(true);
      loadResults();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Publishing failed');
    } finally { setPublishing(false); }
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Student ID', 'Hall Ticket', 'Total Marks', 'Percentage', 'Grade', 'GPA', 'Status'];
    const rows = results.map(r => [
      `${r.first_name} ${r.last_name}`, r.student_id, r.hall_ticket_number,
      r.total_marks, r.percentage, r.grade, r.gpa, r.status
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `results_${examId}.csv`; a.click();
  };

  const filtered = results.filter(r =>
    !search || r.student_id?.toLowerCase().includes(search.toLowerCase()) ||
    `${r.first_name} ${r.last_name}`.toLowerCase().includes(search.toLowerCase())
  );

  // Stats
  const total = results.length;
  const passed = results.filter(r => r.status === 'pass').length;
  const passRate = total ? ((passed / total) * 100).toFixed(1) : 0;
  const avgPct = total ? (results.reduce((sum, r) => sum + (parseFloat(r.percentage) || 0), 0) / total).toFixed(1) : 0;

  return (
    <div className="space-y-6">
      <div>
        <button onClick={() => navigate('/exams')} className="flex items-center gap-2 text-dark-400 hover:text-dark-200 mb-4 text-sm">
          <FiArrowLeft className="w-4 h-4" /> Back to Examinations
        </button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <FiBarChart2 className="text-primary-400" /> Examination Results
            </h1>
            <p className="page-subtitle">{examInfo?.title}</p>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            {results.length === 0 && isAdmin() && (
              <button onClick={handleCalculate} disabled={calculating} className="btn-secondary">
                {calculating ? <div className="spinner w-4 h-4" /> : <FiCheck className="w-4 h-4" />}
                Calculate Results
              </button>
            )}
            {results.length > 0 && !isPublished && isAdmin() && (
              <button onClick={handlePublish} disabled={publishing} className="btn-success">
                {publishing ? <div className="spinner w-4 h-4" /> : <FiSend className="w-4 h-4" />}
                Publish Results
              </button>
            )}
            {isPublished && <span className="badge badge-success flex items-center gap-1"><FiCheck className="w-3 h-3" /> Published</span>}
            {results.length > 0 && (
              <button onClick={exportToCSV} className="btn-secondary">
                <FiDownload className="w-4 h-4" /> Export CSV
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      {results.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Students', value: total, icon: FiUsers, color: 'text-blue-400' },
            { label: 'Passed', value: passed, icon: FiAward, color: 'text-emerald-400' },
            { label: 'Pass Rate', value: `${passRate}%`, icon: FiPercent, color: passRate >= 60 ? 'text-emerald-400' : 'text-red-400' },
            { label: 'Avg Score', value: `${avgPct}%`, icon: FiBarChart2, color: 'text-primary-400' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="card p-5">
              <div className="flex items-center gap-3">
                <Icon className={`w-5 h-5 ${color}`} />
                <div>
                  <p className="text-xs text-dark-400">{label}</p>
                  <p className={`text-xl font-bold font-display ${color}`}>{value}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      {results.length > 0 && (
        <div className="relative max-w-xs">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-400 w-4 h-4" />
          <input type="text" placeholder="Search student..." value={search}
            onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
        </div>
      )}

      {/* Results Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16"><div className="spinner w-8 h-8" /></div>
        ) : results.length === 0 ? (
          <div className="empty-state">
            <FiBarChart2 className="w-12 h-12 mb-4 text-dark-700" />
            <p className="font-medium text-dark-400">No results yet</p>
            <p className="text-sm mt-1 text-dark-600">Calculate results after all marks are finalized</p>
            {isAdmin() && (
              <button onClick={handleCalculate} disabled={calculating} className="btn-primary mt-4">
                {calculating ? <div className="spinner w-4 h-4" /> : 'Calculate Results'}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student</th>
                  <th>Parent ID</th>
                  <th>Total</th>
                  <th>%</th>
                  <th>Grade</th>
                  <th>CGPA</th>
                  <th>Status</th>
                  {isPublished && <th>Marksheet</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, idx) => (
                  <tr key={r.student_id}>
                    <td className="text-dark-500 text-xs">{idx + 1}</td>
                    <td>
                      <div>
                        <p className="font-medium text-dark-200">{r.first_name} {r.last_name}</p>
                        <p className="text-xs text-dark-500">{r.student_id}</p>
                      </div>
                    </td>
                    <td className="font-mono text-xs text-dark-400">{r.hall_ticket_number || '-'}</td>
                    <td className="font-semibold text-dark-200">{r.total_marks}</td>
                    <td>
                      <span className={`font-bold ${parseFloat(r.percentage) >= 50 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {parseFloat(r.percentage).toFixed(1)}%
                      </span>
                    </td>
                    <td>
                      <span className={`font-bold text-lg ${GRADE_COLORS[r.grade] || 'text-dark-300'}`}>
                        {r.grade}
                      </span>
                    </td>
                    <td className="font-mono text-sm text-dark-300">{parseFloat(r.gpa || 0).toFixed(2)}</td>
                    <td>
                      <span className={`badge ${r.status === 'pass' ? 'badge-success' : 'badge-danger'}`}>
                        {r.status?.toUpperCase()}
                      </span>
                    </td>
                    {isPublished && (
                      <td>
                        {r.verification_uuid && (
                          <a href={`/verify/${r.verification_uuid}`} target="_blank" rel="noopener noreferrer"
                            className="btn-outline btn-sm">
                            View
                          </a>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
