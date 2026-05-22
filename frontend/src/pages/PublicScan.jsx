import React, { useState } from 'react';
import { Loader2, Link as LinkIcon, Image as ImageIcon, UploadCloud, AlertCircle } from 'lucide-react';
import ConsumerResultCard from '../components/ConsumerResultCard';

export default function PublicScan() {
  const [tab, setTab] = useState('url'); // 'url' or 'image'
  const [url, setUrl] = useState('');
  const [imageFile, setImageFile] = useState(null);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultData, setResultData] = useState(null);

  const handleImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (tab === 'url' && !url) {
      setError('Please enter a product URL');
      return;
    }
    if (tab === 'image' && !imageFile) {
      setError('Please select an image file');
      return;
    }

    setLoading(true);
    
    const formData = new FormData();
    if (tab === 'url') {
      formData.append('url', url);
    } else {
      formData.append('image', imageFile);
    }

    try {
      const analyzeRes = await fetch('http://localhost:8000/api/analyze/', {
        method: 'POST',
        body: formData,
      });
      
      const analyzeData = await analyzeRes.json();
      
      if (!analyzeRes.ok) {
        throw new Error(analyzeData.detail || 'Analysis failed. Please try again.');
      }

      // Analysis successful, now fetch the full product data
      const productId = analyzeData.product_id;
      const productRes = await fetch(`http://localhost:8000/api/products/${productId}`);
      const productData = await productRes.json();

      if (!productRes.ok) {
         throw new Error('Failed to retrieve analysis results.');
      }

      setResultData(productData);

    } catch (err) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setResultData(null);
    setUrl('');
    setImageFile(null);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-[560px]">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-extrabold text-indigo-600 tracking-tight mb-2">CompliCheck.</h1>
          <p className="text-gray-500 font-medium text-lg">Check if a product is safe before you buy</p>
        </div>

        {/* State Content */}
        {loading ? (
          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-12 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Analysing product...</h2>
            <p className="text-gray-500">Checking against Indian compliance standards.</p>
          </div>
        ) : resultData ? (
          <div className="space-y-6">
            <ConsumerResultCard data={resultData} />
            <button 
              onClick={resetForm}
              className="w-full text-indigo-600 font-bold hover:text-indigo-800 transition-colors py-2"
            >
              Check another product
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-8">
            <div className="flex space-x-2 mb-6 bg-gray-100 p-1.5 rounded-2xl">
              <button 
                onClick={() => setTab('url')}
                className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-xl font-bold transition-all ${tab === 'url' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <LinkIcon className="w-4 h-4" />
                <span>Paste a URL</span>
              </button>
              <button 
                onClick={() => setTab('image')}
                className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-xl font-bold transition-all ${tab === 'image' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Upload image</span>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {tab === 'url' ? (
                <div className="mb-8">
                  <label className="block text-gray-700 font-bold mb-3">Product Link (Amazon / Flipkart)</label>
                  <input 
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://amazon.in/dp/..."
                    className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all font-medium"
                  />
                </div>
              ) : (
                <div className="mb-8">
                  <label className="block text-gray-700 font-bold mb-3">Product Photo</label>
                  <div 
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    className="w-full border-2 border-dashed border-gray-300 bg-gray-50 rounded-2xl p-8 flex flex-col items-center justify-center text-center hover:bg-gray-100 transition-colors relative cursor-pointer"
                  >
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={handleImageChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {imageFile ? (
                      <div className="flex flex-col items-center">
                        <CheckCircle className="w-10 h-10 text-emerald-500 mb-2" />
                        <span className="font-bold text-gray-800">{imageFile.name}</span>
                        <span className="text-sm text-gray-500 mt-1">Click or drag to replace</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <UploadCloud className="w-10 h-10 text-indigo-400 mb-3" />
                        <span className="font-bold text-gray-700 mb-1">Drag and drop an image here</span>
                        <span className="text-sm text-gray-500">or click to browse</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl font-medium text-sm flex items-start">
                  <AlertCircle className="w-5 h-5 mr-2 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button 
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-lg py-4 rounded-2xl shadow-lg shadow-indigo-200 transition-all transform hover:-translate-y-0.5"
              >
                Check this product
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
