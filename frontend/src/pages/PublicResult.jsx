import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import ConsumerResultCard from '../components/ConsumerResultCard';

export default function PublicResult() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch(`http://localhost:8000/api/products/${id}`)
      .then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then(json => {
        setData(json);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setError(true);
        setLoading(false);
      });
  }, [id]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-12 px-4 font-sans">
      <div className="mb-10 text-center">
        <Link to="/scan" className="text-4xl font-extrabold text-indigo-600 tracking-tight hover:opacity-90 transition-opacity">
          VeriComply.
        </Link>
      </div>

      <div className="w-full max-w-[560px]">
        {loading ? (
          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-12 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Loading result...</h2>
          </div>
        ) : error || !data ? (
          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-12 flex flex-col items-center justify-center text-center">
            <AlertCircle className="w-16 h-16 text-gray-400 mb-6" />
            <h2 className="text-2xl font-bold text-gray-900 mb-3">Result Not Found</h2>
            <p className="text-gray-500 mb-8">This scan result was not found or has expired.</p>
            <Link 
              to="/scan"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-md"
            >
              Scan a new product
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <ConsumerResultCard data={data} />
            <div className="text-center mt-6">
              <Link 
                to="/scan"
                className="text-indigo-600 font-bold hover:text-indigo-800 transition-colors py-2"
              >
                Check another product
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
