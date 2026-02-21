/**
 * Public Result Verification Page
 * No auth required - verify via URL
 */
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { marksAPI } from '../utils/api';
import { FiCheckCircle, FiXCircle, FiShield, FiSearch } from 'react-icons/fi';
import { HiOutlineAcademicCap } from 'react-icons/hi';

export default function VerifyResultPage() {
  const { uuid } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (uuid) {
      marksAPI.verifyResult(uuid)
        .then(r => setResult(r.data.data))
        .catch(err => setError(err.response?.data?.message || 'Result not found'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [uuid]);

  const GRADE_COLORS = {
    'O': 'text-emerald-400', 'A+': 'text-green-400', 'A': 'text-lime-400',
    'B+': 'text-yellow-400', 'B': 'text-amber-400', 'C': 'text-orange-400', 'F': 'text-red-400',
  };

  return (
    <div className="min-h-screen bg-dark-950 flex flex-col items-center justify-center p-4">
      {/* Bg */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-96 h-96 bg-primary-600/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-secondary-500/5 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-500 shadow-glow mb-3">
            <HiOutlineAcademicCap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-xl font-bold font-display text-gradient">Result Verification</h1>
          <p className="text-dark-400 text-sm">Secure Examination Portal</p>
        </div>

        <div className="card-glass p-8">
          {loading && (
            <div className="flex items-center justify-center py-8">
              <div className="spinner w-10 h-10" />
            </div>
          )}

          {error && !loading && (
            <div className="text-center">
              <FiXCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-dark-100 mb-2">Verification Failed</h3>
              <p className="text-dark-400 text-sm">{error}</p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-6 animate-fade-in">
              {/* Verified banner */}
              <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <FiCheckCircle className="w-6 h-6 text-emerald-400 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-emerald-300">Verified Result</p>
                  <p className="text-xs text-dark-400">Cryptographically verified by ExamPortal</p>
                </div>
                <FiShield className="w-5 h-5 text-emerald-600 ml-auto" />
              </div>

              {/* Student Info */}
              <div>
                <h3 className="text-lg font-bold font-display text-dark-50">{result.student_name}</h3>
                <p className="text-dark-400 text-sm">{result.student_id} • {result.hall_ticket_number}</p>
              </div>

              {/* Exam Info */}
              <div className="p-4 rounded-xl bg-dark-900">
                <p className="text-xs text-dark-500 mb-1">Examination</p>
                <p className="text-dark-200 font-medium">{result.exam_title}</p>
                <p className="text-dark-400 text-sm mt-0.5">{result.department} • Semester {result.semester} • {result.academic_year}</p>
              </div>

              {/* Results */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-dark-900 text-center">
                  <p className="text-xs text-dark-500 mb-1">Total Marks</p>
                  <p className="text-2xl font-bold text-dark-100">{result.total_marks}</p>
                </div>
                <div className="p-4 rounded-xl bg-dark-900 text-center">
                  <p className="text-xs text-dark-500 mb-1">Percentage</p>
                  <p className="text-2xl font-bold text-dark-100">{parseFloat(result.percentage).toFixed(1)}%</p>
                </div>
                <div className="p-4 rounded-xl bg-dark-900 text-center">
                  <p className="text-xs text-dark-500 mb-1">Grade</p>
                  <p className={`text-3xl font-bold ${GRADE_COLORS[result.grade] || 'text-dark-300'}`}>{result.grade}</p>
                </div>
                <div className="p-4 rounded-xl bg-dark-900 text-center">
                  <p className="text-xs text-dark-500 mb-1">Status</p>
                  <span className={`badge text-base px-3 py-1 ${result.status === 'pass' ? 'badge-success' : 'badge-danger'}`}>
                    {result.status?.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Published Date */}
              {result.published_at && (
                <p className="text-center text-xs text-dark-500">
                  Published on {new Date(result.published_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              )}
            </div>
          )}
        </div>

        <p className="text-center text-dark-600 text-xs mt-6">
          <Link to="/login" className="hover:text-dark-400 transition-colors">← Return to Portal</Link>
        </p>
      </div>
    </div>
  );
}
