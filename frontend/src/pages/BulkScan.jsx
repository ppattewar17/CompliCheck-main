import React, { useState, useEffect, useRef } from 'react';
import { UploadCloud, File, CheckCircle, AlertTriangle, XCircle, Search, Filter } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function BulkScan() {
  const [file, setFile] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(null); // { status, processed, total }
  const [results, setResults] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  
  const [filterRisk, setFilterRisk] = useState('All');
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const startUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://localhost:8000/api/bulk/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        alert('Upload failed: ' + errorData.detail);
        return;
      }

      const data = await response.json();
      setJobId(data.job_id);
      setProgress({ status: 'pending', processed: 0, total: 1 }); // temporary total
    } catch (err) {
      console.error(err);
      alert('Upload failed. Ensure backend is running.');
    }
  };

  useEffect(() => {
    if (!jobId) return;

    const eventSource = new EventSource(`http://localhost:8000/api/bulk/${jobId}/stream`);

    eventSource.addEventListener('progress', (e) => {
      const data = JSON.parse(e.data);
      setProgress(data);

      if (data.status === 'completed' || data.status === 'failed') {
        eventSource.close();
        fetchResults(jobId);
      }
    });

    eventSource.addEventListener('error', (e) => {
      console.error("SSE Error", e);
      eventSource.close();
    });

    return () => {
      eventSource.close();
    };
  }, [jobId]);

  const fetchResults = async (id) => {
    try {
      const res = await fetch(`http://localhost:8000/api/bulk/${id}`);
      const data = await res.json();
      setResults(data);
    } catch (err) {
      console.error(err);
    }
  };

  const getRiskColor = (risk) => {
    if (risk === 'Safe') return 'text-green-500';
    if (risk === 'Medium Risk') return 'text-yellow-500';
    if (risk === 'High Risk') return 'text-red-500';
    return 'text-gray-500';
  };

  const getRiskBg = (risk) => {
    if (risk === 'Safe') return 'bg-green-100 text-green-800';
    if (risk === 'Medium Risk') return 'bg-yellow-100 text-yellow-800';
    if (risk === 'High Risk') return 'bg-red-100 text-red-800';
    return 'bg-gray-100 text-gray-800';
  };

  // Prepare chart data
  let chartData = [];
  const COLORS = ['#10B981', '#F59E0B', '#EF4444', '#6B7280']; // Safe, Medium, High, Unknown
  if (results) {
    let safe = 0, medium = 0, high = 0, unknown = 0;
    results.products.forEach(p => {
      if (p.status !== 'success') return;
      if (p.compliance?.risk_level === 'Safe') safe++;
      else if (p.compliance?.risk_level === 'Medium Risk') medium++;
      else if (p.compliance?.risk_level === 'High Risk') high++;
      else unknown++;
    });
    chartData = [
      { name: 'Safe', value: safe },
      { name: 'Medium Risk', value: medium },
      { name: 'High Risk', value: high },
      { name: 'Unknown', value: unknown }
    ].filter(d => d.value > 0);
  }

  const filteredProducts = results?.products.filter(p => {
    if (filterRisk === 'All') return true;
    return p.compliance?.risk_level === filterRisk;
  }) || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Bulk Scanner</h1>
          <p className="text-gray-500 mt-1">Upload a CSV or Excel file to scan multiple products at once.</p>
        </div>
      </div>

      {!jobId && !results && (
        <div 
          className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
            isDragging ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 hover:border-gray-400'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <UploadCloud className="mx-auto h-16 w-16 text-gray-400 mb-4" />
          <h3 className="text-xl font-medium text-gray-900 mb-2">Drag and drop your file here</h3>
          <p className="text-gray-500 mb-6">Supported formats: .csv, .xlsx</p>
          
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            accept=".csv,.xlsx,.xls" 
            className="hidden" 
          />
          
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-white border border-gray-300 text-gray-700 px-6 py-2 rounded-lg hover:bg-gray-50 mr-4 shadow-sm"
          >
            Browse Files
          </button>
          
          {file && (
            <button 
              onClick={startUpload}
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 shadow-sm"
            >
              Start Scan
            </button>
          )}

          {file && (
            <div className="mt-6 flex items-center justify-center text-sm text-gray-600 bg-gray-50 max-w-md mx-auto p-3 rounded-lg border border-gray-200">
              <File className="w-4 h-4 mr-2" />
              {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </div>
          )}
        </div>
      )}

      {progress && progress.status !== 'completed' && progress.status !== 'failed' && (
        <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Scanning in Progress...</h3>
          <div className="w-full bg-gray-200 rounded-full h-4 mb-4 overflow-hidden">
            <div 
              className="bg-indigo-600 h-4 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${Math.max(5, (progress.processed / progress.total) * 100)}%` }}
            ></div>
          </div>
          <p className="text-gray-600 text-center font-medium">
            {progress.processed} of {progress.total} products scanned ({(progress.processed / progress.total * 100).toFixed(0)}%)
          </p>
        </div>
      )}

      {results && (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {/* Dashboard Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="col-span-1 md:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex items-center">
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Scan Complete</h3>
                <p className="text-gray-500 mb-6">Processed {results.job.total} products from <span className="font-medium text-gray-700">{results.job.filename}</span></p>
                <div className="flex space-x-6">
                  <div className="flex flex-col">
                    <span className="text-3xl font-bold text-gray-900">{results.products.filter(p => p.compliance?.risk_level === 'Safe').length}</span>
                    <span className="text-sm font-medium text-green-600 flex items-center"><CheckCircle className="w-4 h-4 mr-1"/> Safe</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-3xl font-bold text-gray-900">{results.products.filter(p => p.compliance?.risk_level === 'Medium Risk').length}</span>
                    <span className="text-sm font-medium text-yellow-600 flex items-center"><AlertTriangle className="w-4 h-4 mr-1"/> Medium Risk</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-3xl font-bold text-gray-900">{results.products.filter(p => p.compliance?.risk_level === 'High Risk').length}</span>
                    <span className="text-sm font-medium text-red-600 flex items-center"><XCircle className="w-4 h-4 mr-1"/> High Risk</span>
                  </div>
                </div>
              </div>
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Filter className="w-5 h-5 mr-2 text-gray-500" />
                Filters
              </h3>
              <div className="space-y-3">
                {['All', 'Safe', 'Medium Risk', 'High Risk'].map(risk => (
                  <label key={risk} className="flex items-center space-x-3 cursor-pointer">
                    <input 
                      type="radio" 
                      name="risk" 
                      className="form-radio h-4 w-4 text-indigo-600"
                      checked={filterRisk === risk}
                      onChange={() => setFilterRisk(risk)}
                    />
                    <span className="text-gray-700">{risk}</span>
                  </label>
                ))}
              </div>
              <button 
                onClick={() => { setFile(null); setJobId(null); setResults(null); setProgress(null); }}
                className="mt-8 w-full bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 font-medium transition-colors"
              >
                Scan Another File
              </button>
            </div>
          </div>

          {/* Results Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Product Analysis</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3">Product Name</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Risk Level</th>
                    <th className="px-6 py-3">Score</th>
                    <th className="px-6 py-3">Top Violations</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-900 max-w-xs truncate" title={p.product_name}>
                        {p.product_name}
                      </td>
                      <td className="px-6 py-4">
                        {p.status === 'success' ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Success
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800" title={p.error_message}>
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {p.status === 'success' && p.compliance && (
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRiskBg(p.compliance.risk_level)}`}>
                            {p.compliance.risk_level}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {p.status === 'success' && p.compliance && (
                          <span className={`font-bold ${getRiskColor(p.compliance.risk_level)}`}>
                            {p.compliance.score}/100
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-500 max-w-md">
                        {p.status === 'success' && p.top_violations?.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-1">
                            {p.top_violations.map((v, i) => (
                              <li key={i} className="truncate" title={v}>{v}</li>
                            ))}
                          </ul>
                        ) : p.status === 'success' ? (
                          <span className="text-gray-400 italic">None</span>
                        ) : (
                          <span className="text-red-500 text-xs">{p.error_message}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredProducts.length === 0 && (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-gray-500">
                        No products match the selected filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
