import React, { useState } from 'react';
import { Upload, Link as LinkIcon, Loader2, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Analyze() {
  const [method, setMethod] = useState('upload'); // 'upload' or 'url'
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (method === 'upload' && !file) {
      setError('Please select an image to upload.');
      return;
    }
    if (method === 'url' && !url) {
      setError('Please enter a product URL.');
      return;
    }

    setLoading(true);
    setError('');

    const formData = new FormData();
    if (method === 'upload') {
      formData.append('image', file);
    } else {
      formData.append('url', url);
    }

    try {
      const response = await fetch('http://localhost:8000/api/analyze', {
        method: 'POST',
        body: formData,
      });
      
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || 'Analysis failed. Please check the backend or your API key limit.');
      }
      
      // Navigate to results page
      navigate(`/result/${data.product_id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[800px] mx-auto space-y-8 pt-6">
      <div className="text-center mb-10">
        <h1 className="text-[40px] font-extrabold text-gray-900 tracking-tight leading-tight">Run Analysis.</h1>
        <p className="text-gray-500 mt-3 font-medium text-lg">Upload product packaging or provide a marketplace URL to execute automated compliance screening.</p>
      </div>

      <div className="bg-white p-10 md:p-12 rounded-[36px] shadow-[0_8px_40px_rgba(0,0,0,0.04)] ring-1 ring-gray-100/50">
        
        {/* iOS Style Segmented Control */}
        <div className="flex bg-gray-100/80 p-1.5 rounded-2xl mb-10 relative">
          <button
            onClick={() => setMethod('upload')}
            className={`flex-1 py-3 text-center font-bold text-[15px] transition-all duration-300 rounded-xl relative z-10 ${
              method === 'upload' ? 'bg-white text-gray-900 shadow-[0_2px_10px_rgba(0,0,0,0.05)]' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Upload className="inline w-[18px] h-[18px] mr-2 stroke-[2.5px] -mt-0.5" /> Image
          </button>
          <button
            onClick={() => setMethod('url')}
            className={`flex-1 py-3 text-center font-bold text-[15px] transition-all duration-300 rounded-xl relative z-10 ${
              method === 'url' ? 'bg-white text-gray-900 shadow-[0_2px_10px_rgba(0,0,0,0.05)]' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <LinkIcon className="inline w-[18px] h-[18px] mr-2 stroke-[2.5px] -mt-0.5" /> URL Link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {error && (
            <div className="bg-red-50/50 border border-red-100 text-red-600 p-5 rounded-2xl text-sm font-semibold flex items-center">
               <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center mr-3 shrink-0">!</div>
               {error}
            </div>
          )}

          {method === 'upload' ? (
            <div className="flex items-center justify-center w-full">
              <label htmlFor="dropzone-file" className={`group flex flex-col items-center justify-center w-full h-[280px] border-2 border-dashed rounded-[28px] cursor-pointer bg-[#FAFAFA] hover:bg-gray-50 transition-all duration-300 relative overflow-hidden ${file ? 'border-blue-400 bg-blue-50/30' : 'border-gray-200 hover:border-gray-300'}`}>
                {file && <div className="absolute inset-0 bg-blue-50/50 backdrop-blur-sm z-0"></div>}
                <div className="flex flex-col items-center justify-center pt-5 pb-6 relative z-10">
                  <div className={`p-4 rounded-full mb-4 transition-all duration-300 ${file ? 'bg-blue-100 text-blue-600 shadow-sm' : 'bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)] text-gray-400 group-hover:scale-110'}`}>
                    <Upload className="w-8 h-8 stroke-[2px]" />
                  </div>
                  {file ? (
                    <div className="text-center">
                      <p className="text-lg text-blue-700 font-extrabold">{file.name}</p>
                      <p className="text-sm text-blue-500/80 font-semibold mt-1">Ready to analyze</p>
                    </div>
                  ) : (
                    <>
                      <p className="mb-2 text-lg text-gray-600 font-medium"><span className="font-extrabold text-gray-900">Click to upload</span> or drag and drop</p>
                      <p className="text-sm font-semibold text-gray-400">High-res PNG, JPG or JPEG</p>
                    </>
                  )}
                </div>
                <input id="dropzone-file" type="file" className="hidden" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
              </label>
            </div>
          ) : (
            <div>
              <label className="block text-[15px] font-bold text-gray-900 mb-3 ml-1">Marketplace Product URL</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                  <LinkIcon className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://www.amazon.in/dp/..."
                  className="w-full pl-12 pr-6 py-4 rounded-[20px] bg-[#FAFAFA] border border-gray-200 focus:bg-white focus:ring-4 focus:ring-gray-900/5 focus:border-gray-900 font-medium text-gray-900 outline-none transition-all duration-300 shadow-inner placeholder-gray-400"
                />
              </div>
              <p className="text-sm font-semibold text-gray-400 mt-3 ml-2 flex items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-2"></span> Works universally with major storefronts.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-4.5 px-6 rounded-[22px] text-white font-extrabold text-[16px] tracking-wide flex items-center justify-center transition-all duration-500 overflow-hidden relative group ${
              loading ? 'bg-gray-800 opacity-80 cursor-not-allowed' : 'bg-gray-900 hover:bg-black hover:shadow-[0_12px_30px_rgba(0,0,0,0.2)] hover:-translate-y-1'
            }`}
            style={{ minHeight: '60px' }}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin w-5 h-5 mr-3" />
                Processing via Neural Engine...
              </>
            ) : (
              <>
                <span className="relative z-10 flex items-center">
                  Execute Compliance Scan <Zap className="w-5 h-5 ml-2 fill-current opacity-80 group-hover:scale-110 transition-transform" />
                </span>
                {/* Button shine effect */}
                <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent group-hover:animate-[shimmer_1.5s_infinite] skew-x-12"></div>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
