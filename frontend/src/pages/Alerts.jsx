import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle } from 'lucide-react';

export default function Alerts() {
  const [highRisk, setHighRisk] = useState([]);
  
  useEffect(() => {
    fetch('http://localhost:8000/api/products')
      .then(res => res.json())
      .then(data => {
        const hRisk = data.filter(p => p.compliance?.risk_level === 'High Risk');
        setHighRisk(hRisk);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Compliance Alerts</h1>
        <p className="text-gray-500 mt-1">Products with "High Risk" compliance levels that require immediate attention.</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
        {highRisk.map(p => (
          <div key={p.id} className="bg-white border flex flex-col border-red-200 rounded-xl shadow-sm p-6 relative overflow-hidden transition-all hover:shadow-md">
            <div className="absolute top-0 right-0 p-3 bg-red-50 text-red-600 rounded-bl-xl border-b border-l border-red-100">
              <AlertTriangle className="w-4 h-4 inline mr-1" />
              <span className="text-[10px] font-bold uppercase tracking-wider">High Risk</span>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2 truncate pr-24 mt-2" title={p.name}>{p.name || `Product #${p.id}`}</h3>
            <p className="text-sm text-gray-600 mb-4 inline-block bg-gray-100 px-2 py-1 rounded w-max">Category: {p.category}</p>
            
            <div className="bg-red-50 p-4 rounded-lg mt-auto mb-5 border border-red-100 border-l-4 border-l-red-500">
              <p className="text-sm font-semibold text-red-900">Score: <span className="text-xl">{Math.round(p.compliance?.score)}</span>/100</p>
              <p className="text-xs font-medium text-red-600 mt-1 flex items-center">
                <AlertTriangle className="w-3 h-3 mr-1" /> {p.violations?.length} Violations Detected
              </p>
            </div>
            
            <Link to={`/result/${p.id}`} className="block text-center w-full bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 font-medium py-2.5 px-4 rounded-lg transition-colors focus:ring-2 focus:ring-gray-200 outline-none">
              Review Details
            </Link>
          </div>
        ))}
        {highRisk.length === 0 && (
          <div className="col-span-full py-16 flex flex-col items-center justify-center bg-gray-50 border-2 border-dashed border-gray-200 rounded-2xl text-gray-500">
            <CheckCircle className="w-16 h-16 text-green-400 mb-4" />
            <p className="font-bold text-xl text-gray-700">Great job!</p>
            <p className="text-gray-500 mt-1">No high-risk products found in the catalog.</p>
          </div>
        )}
      </div>
    </div>
  );
}
