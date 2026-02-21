/**
 * Students Management Page
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { studentAPI } from '../utils/api';
import Modal from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import {
  FiPlus, FiSearch, FiEdit2, FiTrash2, FiUpload,
  FiDownload, FiRefreshCw, FiUser, FiFilter,
} from 'react-icons/fi';
import { HiOutlineAcademicCap } from 'react-icons/hi';

export default function StudentsPage() {
  const { isAdmin } = useAuth();
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10 });
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadModal, setIsUploadModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const fileInputRef = useRef();
  const [users, setUsers] = useState([]);
  
  const [form, setForm] = useState({
    userId: '', studentId: '', departmentId: '', semester: '',
    yearOfAdmission: new Date().getFullYear(), gender: '', address: '',
    guardianName: '', guardianPhone: '', bloodGroup: '',
  });

  useEffect(() => {
    studentAPI.getDepartments().then(r => setDepartments(r.data.data));
  }, []);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await studentAPI.getAll({
        page: pagination.page, limit: pagination.limit,
        search: search || undefined,
        department: deptFilter || undefined,
        semester: semFilter || undefined,
      });
      setStudents(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch { toast.error('Failed to load students'); }
    finally { setLoading(false); }
  }, [pagination.page, search, deptFilter, semFilter]);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.userId || !form.studentId || !form.departmentId || !form.semester) {
      toast.error('Please fill in all required fields');
      return;
    }
    setIsSubmitting(true);
    try {
      if (selectedStudent) {
        await studentAPI.update(selectedStudent.id, {
          departmentId: form.departmentId, semester: form.semester,
          address: form.address, guardianName: form.guardianName,
          guardianPhone: form.guardianPhone, bloodGroup: form.bloodGroup,
        });
        toast.success('Student updated successfully');
      } else {
        await studentAPI.create({ ...form });
        toast.success('Student created successfully');
      }
      setIsModalOpen(false);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (student) => {
    if (!confirm(`Deactivate student ${student.student_id}?`)) return;
    try {
      await studentAPI.delete(student.id);
      toast.success('Student deactivated');
      fetchStudents();
    } catch { toast.error('Failed to deactivate student'); }
  };

  const handleBulkUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    setIsSubmitting(true);
    
    try {
      const res = await studentAPI.bulkUpload(formData);
      setUploadResult(res.data.data);
      toast.success(res.data.message);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setIsSubmitting(false);
      e.target.value = '';
    }
  };

  const downloadTemplate = () => {
    const csv = 'email,first_name,last_name,student_id,department_code,semester,year_of_admission,gender,phone\njohn@edu.com,John,Doe,STU2024001,CSE,3,2024,male,1234567890';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'student_upload_template.csv'; a.click();
  };

  const openCreate = () => {
    setSelectedStudent(null);
    setForm({ userId: '', studentId: '', departmentId: '', semester: '', yearOfAdmission: new Date().getFullYear(), gender: '', address: '', guardianName: '', guardianPhone: '', bloodGroup: '' });
    setIsModalOpen(true);
  };

  const openEdit = (student) => {
    setSelectedStudent(student);
    setForm({
      userId: student.user_id, studentId: student.student_id,
      departmentId: student.department_id, semester: student.semester,
      yearOfAdmission: student.year_of_admission, gender: student.gender || '',
      address: student.address || '', guardianName: student.guardian_name || '',
      guardianPhone: student.guardian_phone || '', bloodGroup: student.blood_group || '',
    });
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <HiOutlineAcademicCap className="text-primary-400" /> Student Management
          </h1>
          <p className="page-subtitle">{pagination.total} students enrolled</p>
        </div>
        {isAdmin() && (
          <div className="flex gap-2">
            <button onClick={() => setIsUploadModal(true)} className="btn-secondary">
              <FiUpload className="w-4 h-4" /> Bulk Upload
            </button>
            <button onClick={openCreate} className="btn-primary">
              <FiPlus className="w-4 h-4" /> Add Student
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-400 w-4 h-4" />
            <input type="text" placeholder="Search by name, ID or hall ticket..."
              value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
          </div>
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="input w-full sm:w-48">
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={semFilter} onChange={(e) => setSemFilter(e.target.value)} className="input w-full sm:w-32">
            <option value="">All Semesters</option>
            {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Sem {s}</option>)}
          </select>
          <button onClick={fetchStudents} className="btn-secondary"><FiRefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="table-container">
          {loading ? (
            <div className="flex items-center justify-center py-16"><div className="spinner w-8 h-8" /></div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Hall Ticket</th>
                  <th>Department</th>
                  <th>Sem</th>
                  <th>Status</th>
                  {isAdmin() && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-secondary-500 to-primary-600 flex items-center justify-center text-xs font-bold text-white">
                          {student.first_name?.[0]}{student.last_name?.[0]}
                        </div>
                        <div>
                          <p className="font-medium text-dark-100">{student.first_name} {student.last_name}</p>
                          <p className="text-xs text-dark-500">{student.email}</p>
                        </div>
                      </div>
                    </td>
                    <td><span className="font-mono text-sm text-dark-300">{student.student_id}</span></td>
                    <td><span className="font-mono text-sm text-dark-400">{student.hall_ticket_number || '-'}</span></td>
                    <td>
                      <div>
                        <p className="text-sm text-dark-300">{student.department_code}</p>
                        <p className="text-xs text-dark-500 truncate max-w-[120px]">{student.department_name}</p>
                      </div>
                    </td>
                    <td><span className="badge badge-info">Sem {student.semester}</span></td>
                    <td>
                      <span className={`badge ${student.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {student.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {isAdmin() && (
                      <td>
                        <div className="flex items-center gap-2">
                          <button onClick={() => openEdit(student)} className="btn-icon btn-secondary btn-sm" title="Edit">
                            <FiEdit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(student)} className="btn-icon btn-danger btn-sm" title="Deactivate">
                            <FiTrash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {!loading && students.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-12 text-dark-500">No students found</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {pagination.total > pagination.limit && (
          <div className="p-4 border-t border-dark-700 flex items-center justify-between">
            <span className="text-sm text-dark-400">
              Showing {students.length} of {pagination.total} students
            </span>
            <div className="flex gap-2">
              <button disabled={pagination.page <= 1}
                onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                className="btn-secondary btn-sm disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= Math.ceil(pagination.total / pagination.limit)}
                onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                className="btn-secondary btn-sm disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Student Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}
        title={selectedStudent ? 'Edit Student' : 'Add New Student'} size="lg"
        footer={
          <>
            <button onClick={() => setIsModalOpen(false)} className="btn-secondary">Cancel</button>
            <button onClick={handleSubmit} disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <div className="spinner w-4 h-4" /> : selectedStudent ? 'Update' : 'Create Student'}
            </button>
          </>
        }>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {!selectedStudent && (
            <div className="form-group">
              <label className="label">User ID (link to existing user) *</label>
              <input type="number" value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })}
                placeholder="Enter user ID" className="input" required />
              <p className="text-xs text-dark-500 mt-1">Create the user account first, then link via user ID</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Student ID *</label>
              <input value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                placeholder="STU2024001" className="input" required disabled={!!selectedStudent} />
            </div>
            <div className="form-group">
              <label className="label">Year of Admission</label>
              <input type="number" value={form.yearOfAdmission}
                onChange={(e) => setForm({ ...form, yearOfAdmission: e.target.value })}
                min="2000" max="2099" className="input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="label">Department *</label>
              <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="input" required>
                <option value="">Select Department</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Semester *</label>
              <select value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} className="input" required>
                <option value="">Select</option>
                {[1,2,3,4,5,6,7,8].map(s => <option key={s} value={s}>Semester {s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="form-group">
              <label className="label">Gender</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input">
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label className="label">Blood Group</label>
              <select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} className="input">
                <option value="">Select</option>
                {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map(g => <option key={g}>{g}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Guardian Phone</label>
              <input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                placeholder="9876543210" className="input" />
            </div>
          </div>
          <div className="form-group">
            <label className="label">Guardian Name</label>
            <input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
              placeholder="Parent/Guardian name" className="input" />
          </div>
          <div className="form-group">
            <label className="label">Address</label>
            <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Full address" className="input h-20 resize-none" />
          </div>
        </form>
      </Modal>

      {/* Bulk Upload Modal */}
      <Modal isOpen={isUploadModal} onClose={() => { setIsUploadModal(false); setUploadResult(null); }}
        title="Bulk Upload Students">
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-dark-900 border border-dark-700">
            <p className="text-sm text-dark-300 mb-3">Upload a CSV file with student data. Make sure your file follows the template format.</p>
            <button onClick={downloadTemplate} className="btn-secondary btn-sm">
              <FiDownload className="w-4 h-4" /> Download Template
            </button>
          </div>

          <div className="border-2 border-dashed border-dark-600 rounded-xl p-8 text-center hover:border-primary-500/50 transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}>
            <input ref={fileInputRef} type="file" accept=".csv" onChange={handleBulkUpload} className="hidden" />
            <FiUpload className="w-8 h-8 text-dark-500 mx-auto mb-2" />
            <p className="text-sm text-dark-400">Click to select CSV file or drag and drop</p>
            <p className="text-xs text-dark-600 mt-1">Max 500 students per upload</p>
          </div>

          {isSubmitting && (
            <div className="flex items-center justify-center gap-3 py-4">
              <div className="spinner w-6 h-6" />
              <span className="text-sm text-dark-400">Processing upload...</span>
            </div>
          )}

          {uploadResult && (
            <div className="p-4 rounded-xl bg-dark-900 border border-dark-700 space-y-2">
              <div className="flex gap-4">
                <div className="flex items-center gap-2 text-emerald-400">
                  <div className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="text-sm font-medium">{uploadResult.success} succeeded</span>
                </div>
                <div className="flex items-center gap-2 text-red-400">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <span className="text-sm font-medium">{uploadResult.failed} failed</span>
                </div>
              </div>
              {uploadResult.errors?.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 mt-2">
                  {uploadResult.errors.map((err, i) => (
                    <p key={i} className="text-xs text-red-400">Row {err.row}: {err.error}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
