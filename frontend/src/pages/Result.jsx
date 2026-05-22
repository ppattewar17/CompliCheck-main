import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle, ChevronLeft, Download, Share } from 'lucide-react';

export default function Result() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`http://localhost:8000/api/products/${id}`)
      .then(res => res.json())
      .then(json => {
        setData(json);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div className="text-gray-500 pt-10 pl-4 font-bold">Connecting to datastores...</div>;
  if (!data) return <div className="text-gray-500 pt-10 pl-4 font-bold">Product identity mismatch or not found.</div>;

  const fields = data.extracted_fields || {};
  const violations = data.violations || [];
  const compliance = data.compliance || { score: 0, status: 'Fail', risk_level: 'High Risk' };
  
  const aiExplanation = violations.find(v => v.rule === 'AI Explanation');
  const standardViolations = violations.filter(v => v.rule !== 'AI Explanation');

  const category = data.category || "";
  const getRequiredFields = (cat) => {
    let req = ["mrp", "net_quantity", "manufacturer"];
    if (cat.includes("Food") || cat.includes("Beverages")) req.push("expiry_date", "fssai_license", "ingredients_list");
    else if (cat.includes("Cosmetics")) req.push("ingredients_list");
    else if (cat.includes("Electronics")) return req; // Electronics requires no extra fields
    else req.push("expiry_date");
    return req;
  };
  const requiredFields = getRequiredFields(category);

  return (
    <div className="space-y-8 pt-4 pb-12">
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center space-x-4">
          <Link to="/analyze" className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-[0_4px_20px_rgba(0,0,0,0.08)] hover:scale-105 transition-transform text-gray-900 border border-gray-100">
            <ChevronLeft className="w-6 h-6 stroke-[2.5px]" />
          </Link>
          <h1 className="text-[32px] md:text-[40px] font-extrabold text-gray-900 tracking-tight leading-tight">
            Analysis Result.
          </h1>
        </div>
        <div className="flex items-center space-x-3">
          <button 
            onClick={() => {
              const url = window.location.origin + "/check/" + id;
              navigator.clipboard.writeText(url).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
            className="flex items-center space-x-2 bg-white border-2 border-indigo-100 hover:border-indigo-300 hover:bg-indigo-50 text-indigo-700 px-6 py-3 rounded-full font-bold transition-all transform hover:-translate-y-0.5"
          >
            <Share className="w-5 h-5 stroke-[2.5px]" />
            <span>{copied ? 'Link copied!' : 'Share consumer view'}</span>
          </button>
          <a 
            href={`http://localhost:8000/report/${id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-full font-bold shadow-lg shadow-indigo-200 transition-all transform hover:-translate-y-0.5"
          >
            <Download className="w-5 h-5 stroke-[2.5px]" />
            <span>Download Report</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Image (Span 4) */}
        <div className="lg:col-span-4 space-y-8">
          <div className="bg-white p-8 rounded-[36px] shadow-[0_8px_40px_rgba(0,0,0,0.03)] border border-gray-100/50 flex flex-col items-center">
            {data.image_url ? (
              <img src={data.image_url} alt={data.name} className="max-w-full h-auto rounded-[20px] object-contain max-h-[280px] shadow-sm transform hover:scale-[1.02] transition-transform duration-500" />
            ) : (
              <div className="w-full h-[280px] bg-[#FAFAFA] rounded-[24px] flex flex-col items-center justify-center text-gray-400 border-2 border-dashed border-gray-200">
                <span className="font-semibold mt-2">No Visual Data</span>
              </div>
            )}
            
            <div className="mt-8 w-full">
               <h3 className="text-[20px] leading-snug font-extrabold text-gray-900 mb-4 tracking-tight">{data.name || "Unknown Product"}</h3>
               <div className="flex flex-col space-y-3">
                 <div className="flex justify-between items-center bg-[#FAFAFA] p-4 rounded-2xl border border-gray-100">
                   <span className="text-xs font-extrabold text-gray-400 uppercase tracking-widest">Category</span>
                   <span className="text-sm font-extrabold text-blue-700 bg-blue-100 px-4 py-1.5 rounded-full">{data.category}</span>
                 </div>
               </div>
            </div>
          </div>
        </div>

        {/* Center: Extracted Fields (Span 4) */}
        <div className="lg:col-span-4 bg-white p-8 rounded-[36px] shadow-[0_8px_40px_rgba(0,0,0,0.03)] border border-gray-100/50">
          <h3 className="text-[22px] font-extrabold text-gray-900 mb-8 flex items-center">
             <span className="w-2 h-6 bg-indigo-500 rounded-full mr-3"></span> Smart Extraction
          </h3>
          <div className="space-y-4">
            {Object.keys(fields).filter(k => !['id', 'product_id', 'country_of_origin'].includes(k)).map((key) => {
                  const isRequired = requiredFields.includes(key);
                  const isPresent = !!fields[key];
                  
                  if (!isPresent && !isRequired) return null;
                  
                  let displayStatus = <CheckCircle className="w-[22px] h-[22px] text-emerald-500 stroke-[3px] shrink-0" />;
                  let valueDisplay = <span className="font-extrabold text-[#111827] break-words leading-relaxed">{fields[key]}</span>;
                  
                  if (!isPresent) {
                    displayStatus = <XCircle className="w-[22px] h-[22px] text-red-500 stroke-[3px] shrink-0" />;
                    valueDisplay = <span className="font-bold text-gray-400 italic">Not flagged</span>;
                  }

                  return (
                    <div key={key} className="p-5 bg-[#FAFAFA] rounded-[24px] hover:bg-gray-50 transition-colors border border-gray-100/50 group block">
                      <div className="flex items-center space-x-3.5 mb-2">
                        {displayStatus}
                        <span className="text-[14px] font-extrabold text-gray-500 group-hover:text-gray-700 transition-colors tracking-wide uppercase">
                          {key.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="pl-9 w-full min-w-0">
                        {valueDisplay}
                      </div>
                    </div>
                  )
            })}
          </div>
        </div>

        {/* Right: Violations & Compliance (Span 4) */}
        <div className="lg:col-span-4 space-y-8">
          {/* Status Block */}
          <div className="bg-[#111827] p-10 rounded-[36px] shadow-[0_20px_50px_rgba(0,0,0,0.15)] relative overflow-hidden group border border-gray-800 backdrop-blur-3xl">
            <div className={`absolute top-0 right-0 w-80 h-80 rounded-full mix-blend-screen filter blur-[90px] opacity-20 transform translate-x-12 -translate-y-12 transition-all duration-1000 ${compliance.risk_level === 'Safe' ? 'bg-emerald-400' : 'bg-red-500'}`}></div>
            
            <h3 className="text-[12px] font-extrabold text-gray-400 mb-6 relative z-10 flex items-center uppercase tracking-widest">
              Compliance Target
            </h3>
            
            <div className={`flex items-end justify-between relative z-10 border-b pb-8 mb-8 ${compliance.risk_level === 'Safe' ? 'border-emerald-500/20' : 'border-red-500/20'}`}>
              <div className="flex items-baseline">
                <span className="text-[80px] font-extrabold text-white tracking-tighter leading-none block transform translate-y-2">{compliance.score.toFixed(0)}</span>
                <span className="text-[20px] font-bold text-gray-500 ml-1">/100</span>
              </div>
              <span className={`px-5 py-2.5 rounded-[18px] text-[13px] font-extrabold tracking-widest shadow-lg uppercase border ${
                compliance.risk_level === 'Safe' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                compliance.risk_level === 'Medium Risk' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' :
                'bg-red-500/20 text-red-400 border-red-500/30'
              }`}>
                {compliance.risk_level}
              </span>
            </div>
            
            {aiExplanation && (
              <div className="relative z-10">
                <div className="flex items-center mb-3">
                  <div className="w-1.5 h-4 bg-blue-500 rounded-full mr-3"></div>
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#9CA3AF]">Neural Network Diagnosis</span>
                </div>
                <p className="text-[14px] font-medium leading-[1.65] text-[#D1D5DB]">{aiExplanation.description}</p>
              </div>
            )}
          </div>

          {/* Violations Block */}
          <div className="bg-white p-10 rounded-[36px] shadow-[0_8px_40px_rgba(0,0,0,0.03)] border border-gray-100/50">
            <h3 className="text-[22px] font-extrabold text-gray-900 mb-8 flex items-center">
               <span className="w-2 h-6 bg-red-500 rounded-full mr-3"></span> Incident Directory
            </h3>
            {standardViolations.length > 0 ? (
              <div className="space-y-4">
                {standardViolations.map((v, idx) => (
                  <div key={idx} className="bg-red-50/40 border border-red-100 p-6 rounded-[28px] flex items-start group hover:bg-red-50 transition-colors">
                    <div className="bg-white p-3 rounded-[16px] shadow-sm mr-5 mt-0.5 shrink-0 group-hover:scale-110 transition-transform hidden sm:block">
                      <AlertTriangle className="w-[22px] h-[22px] text-red-500 stroke-[2.5px]" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[16px] font-extrabold text-[#111827] mb-1.5 leading-tight">{v.rule}</p>
                      <p className="text-[14px] font-medium text-gray-500 leading-relaxed pr-2">{v.description}</p>
                      {v.solution && (
                        <div className="mt-3.5 bg-indigo-50/60 border border-indigo-100 rounded-[14px] p-4 text-[13.5px] text-indigo-900 font-medium leading-relaxed">
                          <span className="text-indigo-600 font-extrabold uppercase tracking-widest block text-[10px] mb-1.5">Actionable Solution</span>
                          {v.solution}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-emerald-50/50 border border-emerald-100 p-8 rounded-[32px] flex flex-col items-center text-center">
                <div className="bg-white p-5 rounded-[20px] shadow-sm mb-5">
                  <CheckCircle className="w-8 h-8 text-emerald-500 stroke-[3px]" />
                </div>
                <h3 className="text-[18px] font-extrabold text-emerald-800 mb-2">Clear Operation.</h3>
                <p className="text-[14px] font-semibold text-emerald-600/80 leading-relaxed">Product satisfies regulatory enforcement directives.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
