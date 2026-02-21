/**
 * Audit Logs Page - Admin only
 */
import React, { useState, useEffect, useCallback } from 'react';
import { userAPI } from '../utils/api';
import { FiActivity, FiSearch, FiRefreshCw, FiFilter } from 'react-icons/fi';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [status, setStatus] = useState('');
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15 });

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userAPI.getAuditLogs({
        page: pagination.page, limit: pagination.limit,
        search: search || undefined, action: action || undefined, status: status || undefined,
      });
      setLogs(res.data.data);
      setPagination(prev => ({ ...prev, total: res.data.pagination.total }));
    } catch { console.error('Failed to load audit logs'); }
    finally { setLoading(false); }
  }, [pagination.page, search, action, status]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <FiActivity className="text-primary-400" /> Audit Logs
          </h1>
          <p className="page-subtitle">Track all system activity and security events</p>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-400 w-4 h-4" />
            <input type="text" placeholder="Search by user or details..."
              value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-10" />
          </div>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="input w-full sm:w-44">
            <option value="">All Actions</option>
            <option value="LOGIN">Login</option>
            <option value="LOGOUT">Logout</option>
            <option value="FAILED_LOGIN">Failed Login</option>
            <option value="CREATE_USER">Create User</option>
            <option value="UPDATE_USER">Update User</option>
            <option value="MARKS_FINALIZED">Marks Finalized</option>
            <option value="RESULTS_PUBLISHED">Results Published</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-full sm:w-32">
            <option value="">All Status</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
          </select>
          <button onClick={fetchLogs} className="btn-secondary"><FiRefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-dark-700">
          <span className="text-sm text-dark-400">{pagination.total} events found</span>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-16"><div className="spinner w-8 h-8" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, i) => (
                  <tr key={i}>
                    <td className="text-xs text-dark-400 font-mono whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td>
                      <p className="text-sm font-medium text-dark-200">{log.user_name || 'System'}</p>
                      <p className="text-xs text-dark-500">{log.user_email}</p>
                    </td>
                    <td>
                      <span className="text-xs font-mono bg-dark-900 px-2 py-0.5 rounded-md text-primary-300 border border-dark-700">
                        {log.action}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${log.status === 'success' ? 'badge-success' : 'badge-danger'}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="text-xs text-dark-400 max-w-xs truncate">{log.details}</td>
                    <td className="text-xs font-mono text-dark-500">{log.ip_address || '-'}</td>
                  </tr>
                ))}
                {!loading && logs.length === 0 && (
                  <tr><td colSpan={6} className="text-center py-12 text-dark-500">No audit logs found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {pagination.total > pagination.limit && (
          <div className="p-4 border-t border-dark-700 flex items-center justify-between">
            <span className="text-sm text-dark-400">Page {pagination.page} of {Math.ceil(pagination.total / pagination.limit)}</span>
            <div className="flex gap-2">
              <button disabled={pagination.page <= 1} onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
                className="btn-secondary btn-sm disabled:opacity-40">Prev</button>
              <button disabled={pagination.page >= Math.ceil(pagination.total / pagination.limit)}
                onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
                className="btn-secondary btn-sm disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
