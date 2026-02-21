import React from 'react';
import { Link } from 'react-router-dom';
import { FiHome, FiAlertTriangle } from 'react-icons/fi';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-dark-950 flex items-center justify-center p-4">
      <div className="text-center">
        <div className="text-9xl font-black font-display text-gradient mb-6">404</div>
        <FiAlertTriangle className="w-12 h-12 text-amber-400 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-dark-100 mb-2">Page Not Found</h2>
        <p className="text-dark-400 mb-8">The page you're looking for doesn't exist or has been moved.</p>
        <Link to="/dashboard" className="btn-primary btn-lg">
          <FiHome className="w-5 h-5" /> Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
