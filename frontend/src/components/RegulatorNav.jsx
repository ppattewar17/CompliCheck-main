import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Shield, LogOut, Users } from 'lucide-react';

export default function RegulatorNav() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = () => {
    localStorage.removeItem('regulator_token');
    localStorage.removeItem('regulator_role');
    navigate('/regulator/login');
  };

  const isViolatorsPage = location.pathname.includes('/violators');

  return (
    <nav className="bg-[#111827] text-white border-b border-gray-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-8">
            <Link to="/regulator/dashboard" className="flex items-center space-x-2">
              <Shield className="w-6 h-6 text-indigo-400" />
              <span className="font-extrabold text-xl tracking-tight">CompliCheck Regulator</span>
            </Link>
            
            <div className="hidden md:flex items-center space-x-4">
              <Link 
                to="/regulator/dashboard" 
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${!isViolatorsPage ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800'}`}
              >
                Dashboard
              </Link>
              <Link 
                to="/regulator/violators" 
                className={`flex items-center space-x-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${isViolatorsPage ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800'}`}
              >
                <Users className="w-4 h-4" />
                <span>Systematic Violators</span>
              </Link>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tracking-widest uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              FSSAI Enforcement View
            </span>
            <button 
              onClick={handleSignOut}
              className="flex items-center space-x-2 text-gray-400 hover:text-white transition-colors"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-sm font-medium hidden sm:block">Sign out</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
