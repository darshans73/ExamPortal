/**
 * Marks Entry Page - Faculty enters marks for a schedule
 */
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { marksAPI } from '../utils/api';
import toast from 'react-hot-toast';
import {
  FiSave, FiLock, FiArrowLeft, FiCheckCircle, FiAlertCircle, FiUser,
} from 'react-icons/fi';
import { HiOutlineAcademicCap } from 'react-icons/hi';

export default function MarksEntryPage() {
  const { scheduleId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [marks, setMarks] = useState({});
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);

  useEffect(() => {
    loadMarksEntry();
  }, [scheduleId]);

  const loadMarksEntry = async () => {
    setLoading(true);
    try {
      const res = await marksAPI.getMarksEntry(scheduleId);
      setData(res.data.data);
      
      // Initialize marks state from existing data
      const initMarks = {};
      res.data.data.students.forEach((s) => {
        initMarks[s.student_id] = {
          marksObtained: s.existing_marks?.marks_obtained ?? '',
          isAbsent: s.existing_marks?.is_absent ?? false,
          isMalpractice: s.existing_marks?.is_malpractice ?? false,
          remarks: s.existing_marks?.remarks ?? '',
        };
      });
      setMarks(initMarks);
    } catch (err) {
      toast.error('Failed to load marks data');
      navigate('/exams');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkChange = (studentId, field, value) => {
    setMarks(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const handleSaveMarks = async () => {
    setIsSaving(true);
    try {
      const marksData = Object.entries(marks).map(([studentId, m]) => ({
        studentId: parseInt(studentId),
        marksObtained: m.isAbsent || m.isMalpractice ? 0 : parseFloat(m.marksObtained) || 0,
        isAbsent: m.isAbsent,
        isMalpractice: m.isMalpractice,
        remarks: m.remarks,
      }));

      await marksAPI.submitMarks(scheduleId, { marks: marksData });
      toast.success('Marks saved successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save marks');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinalize = async () => {
    if (!confirm('Are you sure you want to FINALIZE marks? This will LOCK all marks and cannot be undone.')) return;
    setIsFinalizing(true);
    try {
      await handleSaveMarks();
      await marksAPI.finalizeMarks(scheduleId);
      toast.success('Marks finalized and locked!');
      navigate('/exams');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to finalize');
    } finally {
      setIsFinalizing(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="spinner w-10 h-10" /></div>;
  }

  if (!data) return null;

  const isLocked = data.schedule.marks_locked;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <button onClick={() => navigate('/exams')} className="flex items-center gap-2 text-dark-400 hover:text-dark-200 mb-4 text-sm transition-colors">
          <FiArrowLeft className="w-4 h-4" /> Back to Examinations
        </button>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="page-title">Marks Entry</h1>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              <p className="page-subtitle">{data.schedule.subject_name} ({data.schedule.subject_code})</p>
              {isLocked && <span className="badge badge-danger flex items-center gap-1"><FiLock className="w-3 h-3" /> Marks Locked</span>}
            </div>
          </div>
          {!isLocked && (
            <div className="flex gap-2">
              <button onClick={handleSaveMarks} disabled={isSaving} className="btn-secondary">
                {isSaving ? <div className="spinner w-4 h-4" /> : <><FiSave className="w-4 h-4" /> Save Draft</>}
              </button>
              <button onClick={handleFinalize} disabled={isFinalizing || isSaving} className="btn-danger">
                {isFinalizing ? <div className="spinner w-4 h-4" /> : <><FiLock className="w-4 h-4" /> Finalize & Lock</>}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Exam Info Card */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Exam Date', value: new Date(data.schedule.exam_date).toLocaleDateString() },
          { label: 'Time', value: `${data.schedule.start_time} - ${data.schedule.end_time}` },
          { label: 'Room', value: data.schedule.room || 'Not assigned' },
          { label: 'Max Marks', value: data.schedule.max_marks },
        ].map(({ label, value }) => (
          <div key={label} className="card p-4">
            <p className="text-xs text-dark-400 mb-1">{label}</p>
            <p className="text-sm font-semibold text-dark-100">{value}</p>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-sm bg-emerald-500/20 border border-emerald-500/50" />
          <span className="text-dark-400">Marked normally</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-sm bg-amber-500/20 border border-amber-500/50" />
          <span className="text-dark-400">Absent</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-sm bg-red-500/20 border border-red-500/50" />
          <span className="text-dark-400">Malpractice</span>
        </div>
      </div>

      {/* Marks Table */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-dark-700">
          <h3 className="text-sm font-semibold text-dark-200 flex items-center gap-2">
            <HiOutlineAcademicCap className="text-primary-400" />
            {data.students.length} Students
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="w-8">#</th>
                <th>Student</th>
                <th>Hall Ticket</th>
                <th>Marks ({data.schedule.max_marks})</th>
                <th>Absent</th>
                <th>Malpractice</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((student, idx) => {
                const m = marks[student.student_id] || {};
                const rowColor = m.isMalpractice
                  ? 'bg-red-500/5'
                  : m.isAbsent
                  ? 'bg-amber-500/5'
                  : '';

                return (
                  <tr key={student.student_id} className={rowColor}>
                    <td className="text-dark-500 text-xs">{idx + 1}</td>
                    <td>
                      <div>
                        <p className="text-sm font-medium text-dark-200">{student.first_name} {student.last_name}</p>
                        <p className="text-xs text-dark-500">{student.student_id}</p>
                      </div>
                    </td>
                    <td className="font-mono text-xs text-dark-400">{student.hall_ticket_number || '-'}</td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        max={data.schedule.max_marks}
                        disabled={isLocked || m.isAbsent || m.isMalpractice}
                        value={m.marksObtained}
                        onChange={(e) => handleMarkChange(student.student_id, 'marksObtained', e.target.value)}
                        className="input w-24 text-center disabled:opacity-40"
                        placeholder="0"
                      />
                    </td>
                    <td>
                      <label className="flex items-center justify-center cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isLocked || m.isMalpractice}
                          checked={m.isAbsent || false}
                          onChange={(e) => {
                            handleMarkChange(student.student_id, 'isAbsent', e.target.checked);
                            if (e.target.checked) handleMarkChange(student.student_id, 'marksObtained', 0);
                          }}
                          className="w-4 h-4 rounded accent-amber-500"
                        />
                      </label>
                    </td>
                    <td>
                      <label className="flex items-center justify-center cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isLocked || m.isAbsent}
                          checked={m.isMalpractice || false}
                          onChange={(e) => {
                            handleMarkChange(student.student_id, 'isMalpractice', e.target.checked);
                            if (e.target.checked) handleMarkChange(student.student_id, 'marksObtained', 0);
                          }}
                          className="w-4 h-4 rounded accent-red-500"
                        />
                      </label>
                    </td>
                    <td>
                      <input
                        type="text"
                        disabled={isLocked}
                        value={m.remarks || ''}
                        onChange={(e) => handleMarkChange(student.student_id, 'remarks', e.target.value)}
                        placeholder="Optional..."
                        className="input w-40 text-xs disabled:opacity-40"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom actions */}
      {!isLocked && (
        <div className="flex items-center justify-between p-4 card">
          <p className="text-sm text-dark-400">
            Remember to save your work. Finalizing will permanently lock all marks.
          </p>
          <div className="flex gap-3">
            <button onClick={handleSaveMarks} disabled={isSaving} className="btn-secondary">
              {isSaving ? <div className="spinner w-4 h-4" /> : <FiSave className="w-4 h-4" />}
              Save
            </button>
            <button onClick={handleFinalize} disabled={isFinalizing} className="btn-danger">
              <FiLock className="w-4 h-4" /> Finalize
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
