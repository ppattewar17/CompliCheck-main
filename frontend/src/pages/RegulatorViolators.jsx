import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, AlertCircle, Store, ExternalLink } from 'lucide-react';
import RegulatorNav from '../components/RegulatorNav';

function ViolatorCard({ data }) {
  const [expanded, setExpanded] = useState(false);

  const getScoreColor = (score) => {
    if (score >= 80) return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (score >= 60) return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-red-100 text-red-800 border-red-200';
  };

  const getRiskColor = (risk) => {
    if (risk === 'Safe') return 'text-emerald-600';
    if (risk === 'Medium Risk') return 'text-amber-600';
    return 'text-red-600';
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm mb-4 overflow-hidden">
      {/* Header */}
      <div 
        className="p-6 flex flex-col md:flex-row md:items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start space-x-4">
          <div className="bg-red-50 p-3 rounded-xl mt-1 md:mt-0">
            <Store className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-gray-900">{data.seller_domain}</h3>
            <p className="text-sm font-medium text-gray-500 mt-1">
              <span className="text-red-600 font-bold">{data.non_compliant_count}</span> of {data.total_products} products non-compliant
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${getScoreColor(data.avg_score)}`}>
                Avg Score: {data.avg_score.toFixed(0)}
              </span>
              <span className="bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full text-xs font-semibold border border-gray-200">
                Top Issue: {data.most_common_violation !== 'None' ? data.most_common_violation.replace(/_/g, ' ') : '-'}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 md:mt-0 self-end md:self-center">
          <button className="flex items-center text-sm font-bold text-indigo-600 hover:text-indigo-800 transition-colors">
            {expanded ? (
              <><ChevronUp className="w-4 h-4 mr-1" /> Collapse</>
            ) : (
              <><ChevronDown className="w-4 h-4 mr-1" /> Expand</>
            )}
          </button>
        </div>
      </div>

      {/* Expanded Body */}
      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50 p-6">
          <h4 className="text-sm font-bold text-gray-700 mb-4 uppercase tracking-wider">Affected Products</h4>
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">Product Name</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">Score</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">Risk</th>
                  <th className="px-4 py-3 text-right text-xs font-bold text-gray-500">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.products.map(p => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-sm font-bold text-gray-900 truncate max-w-[250px]">{p.product_name}</td>
                    <td className="px-4 py-3 text-sm font-bold">{p.compliance_score.toFixed(0)}</td>
                    <td className={`px-4 py-3 text-sm font-bold ${getRiskColor(p.risk_level)}`}>{p.risk_level}</td>
                    <td className="px-4 py-3 text-right">
                      <a 
                        href={`/check/${p.id}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-indigo-600 hover:text-indigo-800 text-sm font-bold"
                      >
                        View <ExternalLink className="w-3.5 h-3.5 ml-1" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RegulatorViolators() {
  const navigate = useNavigate();
  const [violators, setViolators] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('regulator_token');
    if (!token) {
      navigate('/regulator/login');
      return;
    }

    fetch('http://localhost:8000/regulator/violators', {
      headers: { 'X-Regulator-Token': token }
    })
      .then(res => {
        if (!res.ok) {
          if (res.status === 401) {
            localStorage.removeItem('regulator_token');
            navigate('/regulator/login');
          }
          throw new Error('Failed to fetch violators');
        }
        return res.json();
      })
      .then(data => {
        setViolators(data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [navigate]);

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-gray-500">Loading violators data...</div>;
  if (!violators) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-red-500">Failed to load data.</div>;

  return (
    <div className="min-h-screen bg-gray-50 font-sans pb-12">
      <RegulatorNav />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-2">Systematic violators</h1>
          <p className="text-gray-500 font-medium text-lg">Sellers with 2 or more non-compliant products</p>
        </div>

        {violators.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-3xl p-12 text-center shadow-sm">
            <AlertCircle className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
            <h3 className="text-xl font-extrabold text-gray-900 mb-2">No systematic violators detected yet.</h3>
            <p className="text-gray-500 font-medium">Scan more products to build the dataset and identify patterns of non-compliance.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {violators.map((v, idx) => (
              <ViolatorCard key={idx} data={v} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
