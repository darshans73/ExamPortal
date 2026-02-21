/**
 * My Results Page (Student)
 */
import React, { useState, useEffect } from 'react';
import { marksAPI } from '../utils/api';
import { FiAward, FiExternalLink, FiBook, FiPercent, FiActivity } from 'react-icons/fi';

const GRADE_COLORS = {
  'O': 'text-emerald-400', 'A+': 'text-green-400', 'A': 'text-lime-400',
  'B+': 'text-yellow-400', 'B': 'text-amber-400', 'C': 'text-orange-400', 'F': 'text-red-400',
};

export default function MyResultsPage() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    marksAPI.getMyResults()
      .then(r => setResults(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="spinner w-10 h-10" /></div>;
  }

  const totalExams = results.length;
  const passedExams = results.filter(r => r.status === 'pass').length;
  const avgGpa = totalExams
    ? (results.reduce((sum, r) => sum + (parseFloat(r.gpa) || 0), 0) / totalExams).toFixed(2)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title flex items-center gap-2">
          <FiAward className="text-primary-400" /> My Results
        </h1>
        <p className="page-subtitle">Your examination results and marksheets</p>
      </div>

      {/* Summary Cards */}
      {totalExams > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <FiBook className="w-5 h-5 text-blue-400" />
              <div>
                <p className="text-xs text-dark-400">Total Exams</p>
                <p className="text-2xl font-bold text-blue-400">{totalExams}</p>
              </div>
            </div>
          </div>
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <FiPercent className="w-5 h-5 text-emerald-400" />
              <div>
                <p className="text-xs text-dark-400">Pass Rate</p>
                <p className="text-2xl font-bold text-emerald-400">
                  {totalExams ? ((passedExams / totalExams) * 100).toFixed(0) : 0}%
                </p>
              </div>
            </div>
          </div>
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <FiActivity className="w-5 h-5 text-primary-400" />
              <div>
                <p className="text-xs text-dark-400">Average GPA</p>
                <p className="text-2xl font-bold text-primary-400">{avgGpa}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Results List */}
      {results.length === 0 ? (
        <div className="card p-16 empty-state">
          <FiAward className="w-12 h-12 mb-4 text-dark-700" />
          <p className="font-medium">No results available</p>
          <p className="text-sm mt-1 text-dark-600">Your examination results will appear here once published</p>
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((result) => (
            <div key={result.id} className="card p-6 hover:border-dark-600 transition-all">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold font-display text-dark-100">{result.exam_title}</h3>
                    <span className={`badge ${result.status === 'pass' ? 'badge-success' : 'badge-danger'}`}>
                      {result.status?.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm text-dark-400 mb-3">
                    {result.department_name} • Semester {result.semester} • {result.academic_year}
                  </p>

                  {/* Subject breakdown */}
                  {result.subject_marks && result.subject_marks.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {result.subject_marks.map((sub, i) => (
                        <div key={i} className="p-2 rounded-lg bg-dark-900 border border-dark-700">
                          <p className="text-xs text-dark-500 truncate">{sub.subject_code}</p>
                          <p className="text-sm font-semibold text-dark-200 mt-0.5">
                            {sub.marks_obtained}/{sub.max_marks}
                            {sub.is_absent && <span className="text-amber-400 ml-1">AB</span>}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right - Overall */}
                <div className="text-right flex-shrink-0">
                  <p className={`text-4xl font-bold font-display ${GRADE_COLORS[result.grade] || 'text-dark-300'}`}>
                    {result.grade}
                  </p>
                  <p className="text-sm text-dark-400 mt-1">{parseFloat(result.percentage).toFixed(1)}%</p>
                  <p className="text-xs text-dark-500">GPA: {parseFloat(result.gpa || 0).toFixed(2)}</p>
                  {result.verification_uuid && (
                    <a
                      href={`/verify/${result.verification_uuid}`}
                      target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 mt-2 text-xs text-primary-400 hover:text-primary-300 transition-colors"
                    >
                      <FiExternalLink className="w-3 h-3" /> View Marksheet
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
