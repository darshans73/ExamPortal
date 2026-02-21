/**
 * Examinations Management Page
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { examAPI, studentAPI } from '../utils/api';
import Modal from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  FiPlus, FiSearch, FiBook, FiCalendar,
  FiRefreshCw, FiList, FiClock, FiMapPin,
  FiEdit3, FiChevronDown, FiChevronUp, FiLock,
  FiBarChart2, FiCheckCircle, FiPlay,
} from 'react-icons/fi';

const STATUS_CONFIG = {
  draft:        { badge: 'badge-secondary', label: 'Draft' },
  scheduled:    { badge: 'badge-info',      label: 'Scheduled' },
  ongoing:      { badge: 'badge-warning',   label: 'Ongoing' },
  completed:    { badge: 'badge-success',   label: 'Completed' },
  cancelled:    { badge: 'badge-danger',    label: 'Cancelled' },
};

export default function ExamsPage() {
  const { isAdmin, isFaculty } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10 });
  const [statusFilter, setStatusFilter] = useState('');
  const [isCreateModal, setIsCreateModal] = useState(false);
  const [isScheduleModal, setIsScheduleModal] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedExam, setExpandedExam] = useState(null);
  const [expandedSchedules, setExpandedSchedules] = useState({});
  const [loadingSchedules, setLoadingSchedules] = useState({});

  const [examForm, setExamForm] = useState({
    title: '', examType: 'midterm', departmentId: '', semester: '',
    academicYear: '2024-25', startDate: '', endDate: '', description: '',
  });

  const [scheduleForm, setScheduleForm] = useState({
    subjectId: '', examDate: '', startTime: '09:00', endTime: '12:00',
    room: '', maxMarks: 100, passMarks: 40,
  });

  useEffect(() => {
    studentAPI.getDepartments().then(r => setDepartments(r.data.data)).catch(() => {});
  }, []);

  const fetchExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await examAPI.getAll({
        page: pagination.page, limit: pagination.limit,
        status: statusFilter || undefined,
      });
      setExams(res.data.data || []);
      setPagination(prev => ({ ...prev, total: res.data.pagination?.total || 0 }));
    } catch { toast.error('Failed to load exams'); }
    finally { setLoading(false); }
  }, [pagination.page, statusFilter]);

  useEffect(() => { fetchExams(); }, [fetchExams]);

  // Expand exam and load its schedules
  const toggleExpand = async (examId) => {
    if (expandedExam === examId) {
      setExpandedExam(null);
      return;
    }
    setExpandedExam(examId);
    if (!expandedSchedules[examId]) {
      setLoadingSchedules(prev => ({ ...prev, [examId]: true }));
      try {
        const res = await examAPI.getById(examId);
        setExpandedSchedules(prev => ({ ...prev, [examId]: res.data.data.schedules || [] }));
      } catch {
        toast.error('Failed to load schedules');
        setExpandedSchedules(prev => ({ ...prev, [examId]: [] }));
      } finally {
        setLoadingSchedules(prev => ({ ...prev, [examId]: false }));
      }
    }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    if (!examForm.title || !examForm.departmentId || !examForm.semester) {
      toast.error('Please fill all required fields'); return;
    }
    setIsSubmitting(true);
    try {
      await examAPI.create(examForm);
      toast.success('Exam created successfully');
      setIsCreateModal(false);
      setExamForm({ title: '', examType: 'midterm', departmentId: '', semester: '', academicYear: '2024-25', startDate: '', endDate: '', description: '' });
      fetchExams();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create exam');
    } finally { setIsSubmitting(false); }
  };

  const handleAddSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleForm.subjectId || !scheduleForm.examDate) {
      toast.error('Subject and date are required'); return;
    }
    setIsSubmitting(true);
    try {
      await examAPI.addSchedule(selectedExam.id, scheduleForm);
      toast.success('Schedule added successfully');
      setIsScheduleModal(false);
      setScheduleForm({ subjectId: '', examDate: '', startTime: '09:00', endTime: '12:00', room: '', maxMarks: 100, passMarks: 40 });
      // Refresh schedules for this exam
      setExpandedSchedules(prev => ({ ...prev, [selectedExam.id]: undefined }));
      fetchExams();
      // Reload expanded schedules
      const res = await examAPI.getById(selectedExam.id);
      setExpandedSchedules(prev => ({ ...prev, [selectedExam.id]: res.data.data.schedules || [] }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add schedule');
    } finally { setIsSubmitting(false); }
  };

  const openScheduleModal = async (exam) => {
    setSelectedExam(exam);
    try {
      const res = await examAPI.getSubjects({ department: exam.department_id, semester: exam.semester });
      setSubjects(res.data.data || []);
    } catch { setSubjects([]); }
    setIsScheduleModal(true);
  };

  const handleStatusUpdate = async (exam, newStatus) => {
    try {
      await examAPI.update(exam.id, { status: newStatus });
      toast.success(`Exam marked as ${newStatus}`);
      fetchExams();
    } catch { toast.error('Failed to update status'); }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <FiBook className="text-primary-400" /> Examinations
          </h1>
          <p className="page-subtitle">Manage exams, schedules, and marks entry</p>
        </div>
        {isAdmin() && (
          <button onClick={() => setIsCreateModal(true)} className="btn-primary">
            <FiPlus className="w-4 h-4" /> Create Exam
          </button>
        )}
      </div>

      {/* Workflow Guide */}
      <div className="card p-4 bg-primary-900/20 border-primary-700/30">
        <p className="text-xs text-primary-300 font-medium mb-2">📋 Exam Workflow</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-dark-400">
          <span className="flex items-center gap-1"><FiPlus className="w-3 h-3 text-primary-400"/>Create Exam</span>
          <span className="text-dark-600">→</span>
          <span className="flex items-center gap-1"><FiCalendar className="w-3 h-3 text-blue-400"/>Add Subject Schedules</span>
          <span className="text-dark-600">→</span>
          <span className="flex items-center gap-1"><FiPlay className="w-3 h-3 text-yellow-400"/>Start Exam</span>
          <span className="text-dark-600">→</span>
          <span className="flex items-center gap-1"><FiEdit3 className="w-3 h-3 text-green-400"/>Enter Marks</span>
          <span className="text-dark-600">→</span>
          <span className="flex items-center gap-1"><FiLock className="w-3 h-3 text-red-400"/>Finalize</span>
          <span className="text-dark-600">→</span>
          <span className="flex items-center gap-1"><FiBarChart2 className="w-3 h-3 text-purple-400"/>Calculate & Publish Results</span>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input w-full sm:w-48">
            <option value="">All Status</option>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
          </select>
          <button onClick={fetchExams} className="btn-secondary"><FiRefreshCw className="w-4 h-4" /> Refresh</button>
        </div>
      </div>

      {/* Exams List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="spinner w-10 h-10" />
        </div>
      ) : exams.length === 0 ? (
        <div className="card p-16 text-center">
          <FiBook className="w-12 h-12 text-dark-600 mx-auto mb-4" />
          <p className="text-dark-400 font-medium">No examinations found</p>
          {isAdmin() && (
            <button onClick={() => setIsCreateModal(true)} className="btn-primary mt-4">
              <FiPlus className="w-4 h-4" /> Create First Exam
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {exams.map((exam) => {
            const statusConf = STATUS_CONFIG[exam.status] || STATUS_CONFIG.draft;
            const isExpanded = expandedExam === exam.id;
            const schedules = expandedSchedules[exam.id] || [];
            const isLoadingSch = loadingSchedules[exam.id];

            return (
              <div key={exam.id} className="card hover:border-dark-600 transition-all">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    {/* Left info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className={`badge ${statusConf.badge}`}>{statusConf.label}</span>
                        <span className="badge badge-secondary capitalize">{exam.exam_type}</span>
                        <span className="text-xs text-dark-500">{exam.academic_year}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-dark-100 mb-1">{exam.title}</h3>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-dark-400">
                        <span className="flex items-center gap-1">
                          <FiBook className="w-3.5 h-3.5" /> {exam.department_name} • Sem {exam.semester}
                        </span>
                        <span className="flex items-center gap-1">
                          <FiCalendar className="w-3.5 h-3.5" />
                          {new Date(exam.start_date).toLocaleDateString()} – {new Date(exam.end_date).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <FiList className="w-3.5 h-3.5" /> {exam.total_subjects} subject(s)
                        </span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <div className="flex items-center gap-2">
                        {/* Add Schedule */}
                        {exam.status !== 'completed' && exam.status !== 'cancelled' && isAdmin() && (
                          <button onClick={() => openScheduleModal(exam)} className="btn-secondary btn-sm">
                            <FiPlus className="w-3.5 h-3.5" /> Add Subject
                          </button>
                        )}
                        {/* Start Exam */}
                        {exam.status === 'scheduled' && isAdmin() && (
                          <button onClick={() => handleStatusUpdate(exam, 'ongoing')} className="btn-success btn-sm">
                            <FiPlay className="w-3.5 h-3.5" /> Start Exam
                          </button>
                        )}
                        {/* View Results */}
                        {exam.status === 'completed' && (
                          <button onClick={() => navigate(`/results/${exam.id}`)} className="btn-primary btn-sm">
                            <FiBarChart2 className="w-3.5 h-3.5" /> Results
                          </button>
                        )}
                        {/* Mark as Scheduled */}
                        {exam.status === 'draft' && isAdmin() && (
                          <button onClick={() => handleStatusUpdate(exam, 'scheduled')} className="btn-secondary btn-sm">
                            <FiCheckCircle className="w-3.5 h-3.5" /> Publish
                          </button>
                        )}
                      </div>

                      {/* Expand toggle — primary CTA */}
                      <button
                        onClick={() => toggleExpand(exam.id)}
                        className={`btn-sm flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium transition-all
                          ${isExpanded
                            ? 'bg-primary-600/20 text-primary-300 border border-primary-500/30'
                            : 'bg-dark-700 text-dark-300 border border-dark-600 hover:border-primary-500/50 hover:text-primary-300'
                          }`}
                      >
                        {isExpanded ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
                        {isExpanded ? 'Hide Schedules' : '📋 View Subjects & Enter Marks'}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Schedules */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-dark-700">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-semibold text-dark-200 flex items-center gap-2">
                          <FiCalendar className="w-4 h-4 text-primary-400" />
                          Subject Schedules
                        </h4>
                        {isAdmin() && exam.status !== 'completed' && exam.status !== 'cancelled' && (
                          <button onClick={() => openScheduleModal(exam)} className="btn-primary btn-sm text-xs">
                            <FiPlus className="w-3 h-3" /> Add Subject
                          </button>
                        )}
                      </div>

                      {isLoadingSch ? (
                        <div className="flex items-center justify-center py-8">
                          <div className="spinner w-6 h-6" />
                        </div>
                      ) : schedules.length === 0 ? (
                        <div className="text-center py-8 bg-dark-900/50 rounded-xl border border-dark-700 border-dashed">
                          <FiCalendar className="w-8 h-8 text-dark-600 mx-auto mb-2" />
                          <p className="text-dark-400 text-sm">No subjects scheduled yet</p>
                          {isAdmin() && (
                            <button onClick={() => openScheduleModal(exam)} className="btn-primary btn-sm mt-3">
                              <FiPlus className="w-3.5 h-3.5" /> Add First Subject
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {schedules.map((s) => (
                            <div key={s.id}
                              className="flex items-center justify-between p-4 rounded-xl bg-dark-900 border border-dark-700 hover:border-dark-600 transition-all">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <p className="text-sm font-semibold text-dark-100">{s.subject_name}</p>
                                  <span className="badge badge-secondary text-xs">{s.subject_code}</span>
                                  {s.marks_locked && (
                                    <span className="badge badge-danger text-xs flex items-center gap-1">
                                      <FiLock className="w-2.5 h-2.5" /> Finalized
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-dark-400 flex items-center gap-4">
                                  <span className="flex items-center gap-1">
                                    <FiCalendar className="w-3 h-3" />
                                    {new Date(s.exam_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <FiClock className="w-3 h-3" /> {s.start_time} – {s.end_time}
                                  </span>
                                  {s.room && (
                                    <span className="flex items-center gap-1">
                                      <FiMapPin className="w-3 h-3" /> {s.room}
                                    </span>
                                  )}
                                  <span className="text-dark-500">Max: {s.max_marks} | Pass: {s.pass_marks}</span>
                                </p>
                              </div>

                              {/* ENTER MARKS BUTTON — prominent */}
                              <div className="ml-4 flex-shrink-0">
                                {s.marks_locked ? (
                                  <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                                    <FiCheckCircle className="w-3.5 h-3.5" /> Marks Finalized
                                  </div>
                                ) : (isAdmin() || isFaculty()) ? (
                                  <button
                                    onClick={() => navigate(`/marks/${s.id}`)}
                                    className="btn-primary btn-sm flex items-center gap-1.5"
                                  >
                                    <FiEdit3 className="w-3.5 h-3.5" />
                                    Enter Marks
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.total > pagination.limit && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-dark-400">
            Page {pagination.page} of {Math.ceil(pagination.total / pagination.limit)} ({pagination.total} exams)
          </span>
          <div className="flex gap-2">
            <button disabled={pagination.page <= 1}
              onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
              className="btn-secondary btn-sm disabled:opacity-40">← Prev</button>
            <button disabled={pagination.page >= Math.ceil(pagination.total / pagination.limit)}
              onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
              className="btn-secondary btn-sm disabled:opacity-40">Next →</button>
          </div>
        </div>
      )}

      {/* Create Exam Modal */}
      <Modal isOpen={isCreateModal} onClose={() => setIsCreateModal(false)} title="Create New Examination" size="lg"
        footer={<>
          <button onClick={() => setIsCreateModal(false)} className="btn-secondary">Cancel</button>
          <button onClick={handleCreateExam} disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? <div className="spinner w-4 h-4" /> : 'Create Examination'}
          </button>
        </>}>
        <form className="space-y-4" onSubmit={handleCreateExam}>
          <div className="form-group">
            <label className="label">Examination Title *</label>
            <input value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              placeholder="e.g., End Semester Examination Nov 2024" className="input" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Exam Type *</label>
              <select value={examForm.examType} onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })} className="input">
                <option value="internal">Internal</option>
                <option value="midterm">Mid Term</option>
                <option value="final">Final</option>
                <option value="supplementary">Supplementary</option>
                <option value="practical">Practical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="label">Academic Year *</label>
              <input value={examForm.academicYear} onChange={(e) => setExamForm({ ...examForm, academicYear: e.target.value })}
                placeholder="2024-25" className="input" required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Department *</label>
              <select value={examForm.departmentId} onChange={(e) => setExamForm({ ...examForm, departmentId: e.target.value })} className="input" required>
                <option value="">Select Department</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Semester *</label>
              <select value={examForm.semester} onChange={(e) => setExamForm({ ...examForm, semester: e.target.value })} className="input" required>
                <option value="">Select</option>
                {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Semester {s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Start Date *</label>
              <input type="date" value={examForm.startDate} onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })} className="input" required />
            </div>
            <div className="form-group">
              <label className="label">End Date *</label>
              <input type="date" value={examForm.endDate} onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })} className="input" required />
            </div>
          </div>
          <div className="form-group">
            <label className="label">Description</label>
            <textarea value={examForm.description} onChange={(e) => setExamForm({ ...examForm, description: e.target.value })}
              placeholder="Optional exam description..." className="input h-20 resize-none" />
          </div>
        </form>
      </Modal>

      {/* Add Schedule Modal */}
      <Modal isOpen={isScheduleModal} onClose={() => setIsScheduleModal(false)}
        title={`Add Subject Schedule — ${selectedExam?.title}`}
        footer={<>
          <button onClick={() => setIsScheduleModal(false)} className="btn-secondary">Cancel</button>
          <button onClick={handleAddSchedule} disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? <div className="spinner w-4 h-4" /> : 'Add Schedule'}
          </button>
        </>}>
        <form className="space-y-4" onSubmit={handleAddSchedule}>
          <div className="form-group">
            <label className="label">Subject *</label>
            <select value={scheduleForm.subjectId} onChange={(e) => setScheduleForm({ ...scheduleForm, subjectId: e.target.value })} className="input" required>
              <option value="">Select Subject</option>
              {subjects.length === 0
                ? <option disabled>No subjects found for this dept/semester</option>
                : subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)
              }
            </select>
          </div>
          <div className="form-group">
            <label className="label">Exam Date *</label>
            <input type="date" value={scheduleForm.examDate} onChange={(e) => setScheduleForm({ ...scheduleForm, examDate: e.target.value })} className="input" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Start Time *</label>
              <input type="time" value={scheduleForm.startTime} onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })} className="input" required />
            </div>
            <div className="form-group">
              <label className="label">End Time *</label>
              <input type="time" value={scheduleForm.endTime} onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })} className="input" required />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="form-group">
              <label className="label">Room</label>
              <input value={scheduleForm.room} onChange={(e) => setScheduleForm({ ...scheduleForm, room: e.target.value })}
                placeholder="Room 101" className="input" />
            </div>
            <div className="form-group">
              <label className="label">Max Marks</label>
              <input type="number" value={scheduleForm.maxMarks} onChange={(e) => setScheduleForm({ ...scheduleForm, maxMarks: e.target.value })} className="input" />
            </div>
            <div className="form-group">
              <label className="label">Pass Marks</label>
              <input type="number" value={scheduleForm.passMarks} onChange={(e) => setScheduleForm({ ...scheduleForm, passMarks: e.target.value })} className="input" />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
