import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flag, ExternalLink, Download, Search, AlertTriangle, ShieldCheck, AlertCircle, FileText } from 'lucide-react';
import RegulatorNav from '../components/RegulatorNav';

export default function RegulatorDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  useEffect(() => {
    const token = localStorage.getItem('regulator_token');
    if (!token) {
      navigate('/regulator/login');
      return;
    }

    fetchDashboardData(token);
  }, [navigate]);

  const fetchDashboardData = async (token) => {
    try {
      const res = await fetch('http://localhost:8000/regulator/dashboard', {
        headers: { 'X-Regulator-Token': token }
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem('regulator_token');
          navigate('/regulator/login');
        }
        throw new Error('Failed to fetch dashboard data');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFlag = async (productId, isCurrentlyFlagged) => {
    const token = localStorage.getItem('regulator_token');
    if (!token) return;

    try {
      const url = `http://localhost:8000/regulator/flag/${productId}`;
      const method = isCurrentlyFlagged ? 'DELETE' : 'POST';
      const body = isCurrentlyFlagged ? null : JSON.stringify({ reason: "Manual flag from dashboard" });
      const headers = { 'X-Regulator-Token': token };
      if (!isCurrentlyFlagged) headers['Content-Type'] = 'application/json';

      const res = await fetch(url, { method, headers, body });
      if (res.ok) {
        // Optimistically update UI
        setData(prev => {
          const updatedProducts = prev.products.map(p => 
            p.id === productId ? { ...p, flagged: !isCurrentlyFlagged } : p
          );
          return { ...prev, products: updatedProducts };
        });
      }
    } catch (err) {
      console.error('Failed to flag/unflag', err);
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-gray-500">Loading portal...</div>;
  if (!data) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-red-500">Failed to load data.</div>;

  const categories = ['All', ...new Set(data.products.map(p => p.category).filter(Boolean))];

  const filteredProducts = data.products.filter(p => {
    const matchesSearch = p.product_name.toLowerCase().includes(search.toLowerCase());
    const matchesRisk = riskFilter === 'All' || p.risk_level === riskFilter;
    const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
    return matchesSearch && matchesRisk && matchesCategory;
  });

  const flaggedProducts = data.products.filter(p => p.flagged);

  const renderRiskBadge = (risk) => {
    if (risk === 'Safe') return <span className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-200">Safe</span>;
    if (risk === 'Medium Risk') return <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full text-xs font-bold border border-amber-200">Medium Risk</span>;
    return <span className="bg-red-100 text-red-800 px-2.5 py-1 rounded-full text-xs font-bold border border-red-200">High Risk</span>;
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans pb-12">
      <RegulatorNav />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* Top Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <div className="text-gray-500 text-sm font-bold uppercase tracking-wider mb-2 flex items-center"><FileText className="w-4 h-4 mr-2" /> Total Scans</div>
            <div className="text-4xl font-extrabold text-gray-900">{data.total_products_scanned}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-red-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
            <div className="text-red-500 text-sm font-bold uppercase tracking-wider mb-2 flex items-center"><AlertCircle className="w-4 h-4 mr-2" /> High Risk</div>
            <div className="text-4xl font-extrabold text-red-600">{data.high_risk_count}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-amber-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
            <div className="text-amber-600 text-sm font-bold uppercase tracking-wider mb-2 flex items-center"><AlertTriangle className="w-4 h-4 mr-2" /> Medium Risk</div>
            <div className="text-4xl font-extrabold text-amber-600">{data.medium_risk_count}</div>
          </div>
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-emerald-100 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
            <div className="text-emerald-600 text-sm font-bold uppercase tracking-wider mb-2 flex items-center"><ShieldCheck className="w-4 h-4 mr-2" /> Safe</div>
            <div className="text-4xl font-extrabold text-emerald-600">{data.safe_count}</div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-t-2xl border border-gray-200 border-b-0 flex flex-col md:flex-row items-center justify-between gap-4">
          <h2 className="text-xl font-extrabold text-gray-900 flex-shrink-0">All Scanned Products</h2>
          <div className="flex flex-1 w-full flex-col sm:flex-row gap-3 md:justify-end">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search products..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm w-full"
              />
            </div>
            <select 
              value={riskFilter}
              onChange={e => setRiskFilter(e.target.value)}
              className="py-2 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
            >
              <option value="All">All Risks</option>
              <option value="High Risk">High Risk</option>
              <option value="Medium Risk">Medium Risk</option>
              <option value="Safe">Safe</option>
            </select>
            <select 
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="py-2 px-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
            >
              {categories.map(c => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
            </select>
          </div>
        </div>

        {/* Main Table */}
        <div className="bg-white border border-gray-200 rounded-b-2xl shadow-sm overflow-hidden mb-12">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Product</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Platform</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Score</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Risk</th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Top Violation</th>
                  <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredProducts.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold text-gray-900 truncate max-w-[200px]" title={p.product_name}>{p.product_name}</div>
                      <div className="text-xs text-gray-500">{p.category}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{p.platform}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`text-sm font-extrabold ${p.compliance_score >= 80 ? 'text-emerald-600' : p.compliance_score >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                        {p.compliance_score.toFixed(0)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">{renderRiskBadge(p.risk_level)}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 truncate max-w-[200px]" title={p.top_violation}>{p.top_violation !== 'None' ? p.top_violation.replace(/_/g, ' ') : '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                      <button 
                        onClick={() => handleFlag(p.id, p.flagged)}
                        className={`inline-flex items-center px-2.5 py-1.5 rounded-md border ${p.flagged ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'}`}
                      >
                        <Flag className={`w-4 h-4 mr-1 ${p.flagged ? 'fill-red-700' : ''}`} />
                        {p.flagged ? 'Unflag' : 'Flag'}
                      </button>
                      <a 
                        href={`/check/${p.id}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1.5 rounded-md border border-gray-200 bg-white text-indigo-600 hover:bg-indigo-50"
                      >
                        <ExternalLink className="w-4 h-4 mr-1" /> Evidence
                      </a>
                      <a 
                        href={`http://localhost:8000/report/${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-2.5 py-1.5 rounded-md border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                      >
                        <Download className="w-4 h-4 mr-1" /> PDF
                      </a>
                    </td>
                  </tr>
                ))}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-6 py-8 text-center text-gray-500">No products match your filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Flagged Products Section */}
        <div className="mb-4">
          <h2 className="text-xl font-extrabold text-gray-900 flex items-center">
            <Flag className="w-5 h-5 text-red-500 mr-2 fill-red-500" />
            Flagged for investigation ({flaggedProducts.length})
          </h2>
        </div>
        
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          {flaggedProducts.length === 0 ? (
            <div className="p-8 text-center text-gray-500 font-medium">
              No products flagged yet. Use the Flag action in the main table to mark products for investigation.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-red-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-red-800 uppercase tracking-wider">Product</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-red-800 uppercase tracking-wider">Platform</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-red-800 uppercase tracking-wider">Score</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-red-800 uppercase tracking-wider">Risk</th>
                    <th className="px-6 py-3 text-right text-xs font-bold text-red-800 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {flaggedProducts.map(p => (
                    <tr key={p.id}>
                      <td className="px-6 py-4">
                        <div className="text-sm font-bold text-gray-900 truncate max-w-[200px]">{p.product_name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{p.platform}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-extrabold text-red-600">{p.compliance_score.toFixed(0)}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">{renderRiskBadge(p.risk_level)}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                        <a 
                          href={`/check/${p.id}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-2.5 py-1.5 rounded-md border border-gray-200 bg-white text-indigo-600 hover:bg-indigo-50"
                        >
                          <ExternalLink className="w-4 h-4 mr-1" /> Evidence
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
